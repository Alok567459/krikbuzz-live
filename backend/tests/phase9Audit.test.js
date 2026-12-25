import { spawn } from 'node:child_process';
import http from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { ensureDemoMatch, recordNextBall } from '../src/services/match.service.js';
import {
  attachMatchWebSocketServer,
  formatBallEvent,
} from '../src/websocket/matchSocket.js';

const env = loadEnv();

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages = [];
    ws.on('message', (data) => {
      messages.push({
        receivedAt: Date.now(),
        payload: JSON.parse(data.toString('utf8')),
      });
    });
    ws.once('open', () => resolve({ ws, messages }));
    ws.once('error', reject);
  });
}

async function waitForBallSeq(messages, targetSeq, timeoutMs = 1000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const hit = messages.find(
      (m) => m.payload?.type === 'ball' && m.payload?.seq === targetSeq
    );
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`Timed out waiting for ball seq ${targetSeq}`);
}

describe('Phase 9: Security Audit, WS Latency (1/10/50) & Restart Persistence', () => {
  let app;
  let server;
  let wsServer;
  let baseWsUrl;

  beforeAll(async () => {
    await ensureDemoMatch(prisma);

    app = createApp({
      frontendUrl: env.FRONTEND_URL,
      jwtSecret: env.JWT_SECRET,
      nodeEnv: 'production',
    });

    server = http.createServer(app);
    wsServer = attachMatchWebSocketServer(server, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
      maxConnections: 200,
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseWsUrl = `ws://127.0.0.1:${port}/ws`;
  });

  afterAll(async () => {
    wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  it('enforces CORS, request size limits, SQLi parameterization, and safe production errors', async () => {
    const corsRejected = await request(app)
      .get('/api/matches')
      .set('Origin', 'https://malicious.example.com');
    expect(corsRejected.status).toBe(403);

    const oversizedPayload = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'x'.repeat(120 * 1024) });
    expect(oversizedPayload.status).toBe(413);

    const sqliParam = await request(app)
      .get("/api/matches/' OR 1=1;--/balls?since=0");
    expect(sqliParam.status).toBe(404);
    expect(sqliParam.body).not.toHaveProperty('stack');
  });

  it.each([1, 10, 50])(
    'delivers live demo balls to %i simultaneous WebSocket client(s) under 1000ms with zero duplicates',
    async (clientCount) => {
      const latest = await prisma.ball.findFirst({
        where: { matchId: 'demo' },
        orderBy: { sequenceNumber: 'desc' },
        select: { sequenceNumber: true },
      });
      const startSeq = latest?.sequenceNumber ?? 0;

      const clients = await Promise.all(
        Array.from({ length: clientCount }, () =>
          connectWs(`${baseWsUrl}?matchId=demo&since=${startSeq}`)
        )
      );

      const sentAt = Date.now();
      const recorded = await recordNextBall('demo', { runsScored: 1 }, prisma, (res) =>
        wsServer.broadcastBall(formatBallEvent(res))
      );
      const targetSeq = recorded.ball.sequenceNumber;

      const hits = await Promise.all(
        clients.map((c) => waitForBallSeq(c.messages, targetSeq, 1000))
      );

      const latencies = hits.map((h) => h.receivedAt - sentAt);
      const maxLatency = Math.max(...latencies);
      expect(maxLatency).toBeLessThan(1000);

      for (const c of clients) {
        const seqs = c.messages
          .filter((m) => m.payload.type === 'ball')
          .map((m) => m.payload.seq);
        expect(seqs).toEqual([targetSeq]);
        c.ws.close();
      }
      await new Promise((r) => setTimeout(r, 40));
    }
  );

  it('persists balls and sequence numbers across backend server restarts', async () => {
    const startServer = (port) =>
      spawn('node', ['src/server.js'], {
        env: { ...process.env, PORT: String(port), SIMULATOR_INTERVAL_MS: '600' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

    // Server run #1
    const s1 = startServer(4101);
    await new Promise((r) => setTimeout(r, 1500));
    const res1 = await fetch('http://127.0.0.1:4101/api/matches/demo/balls?since=0').then((r) =>
      r.json()
    );
    s1.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));

    const maxSeqAfterRun1 = res1.balls.at(-1)?.sequenceNumber ?? 0;
    expect(maxSeqAfterRun1).toBeGreaterThan(0);

    // Server run #2
    const s2 = startServer(4102);
    await new Promise((r) => setTimeout(r, 1500));
    const res2 = await fetch(
      `http://127.0.0.1:4102/api/matches/demo/balls?since=${maxSeqAfterRun1 - 1}`
    ).then((r) => r.json());
    s2.kill('SIGTERM');

    const seqs2 = res2.balls.map((b) => b.sequenceNumber);
    expect(seqs2[0]).toBe(maxSeqAfterRun1);
    expect(seqs2.at(-1)).toBeGreaterThan(maxSeqAfterRun1);
  });
});
