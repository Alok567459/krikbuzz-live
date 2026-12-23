import http from 'node:http';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { recordNextBall } from '../src/services/match.service.js';
import {
  attachMatchWebSocketServer,
  formatBallEvent,
} from '../src/websocket/matchSocket.js';

const env = loadEnv();
const WS_MATCH_ID = `ws-test-match-${Date.now()}`;

function connectWs(url, options = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, options);
    const messages = [];
    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString('utf8')));
    });
    ws.once('open', () => resolve({ ws, messages }));
    ws.once('error', reject);
  });
}

function expectUpgradeRejected(url, options = {}) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, options);
    ws.once('open', () => {
      ws.close();
      reject(new Error(`Expected upgrade rejection for ${url}`));
    });
    ws.once('unexpected-response', (_req, res) => {
      resolve(res.statusCode);
    });
    ws.once('error', () => {
      // ignore socket teardown error after unexpected-response
    });
  });
}

async function waitForCount(arr, count, timeoutMs = 3000) {
  const start = Date.now();
  while (arr.length < count) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Timed out waiting for ${count} messages (got ${arr.length})`);
    }
    await new Promise((r) => setTimeout(r, 15));
  }
}

describe('Real-Time WebSocket System (/ws)', () => {
  let server;
  let wsServer;
  let baseWsUrl;

  beforeAll(async () => {
    await prisma.match.create({
      data: {
        id: WS_MATCH_ID,
        title: 'WS Integration Match',
        teamA: 'IND',
        teamB: 'NZ',
        format: 'T20',
        oversLimit: 20,
        status: 'live',
        currentInnings: 1,
      },
    });
    await prisma.innings.create({
      data: {
        matchId: WS_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'NZ',
      },
    });

    const app = createApp({
      frontendUrl: env.FRONTEND_URL,
      jwtSecret: env.JWT_SECRET,
      nodeEnv: 'test',
    });

    server = http.createServer(app);
    wsServer = attachMatchWebSocketServer(server, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
      requireAuth: false,
      heartbeatIntervalMs: 5000,
      maxConnections: 200,
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseWsUrl = `ws://127.0.0.1:${port}/ws`;
  });

  afterAll(async () => {
    wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await prisma.match.deleteMany({ where: { id: WS_MATCH_ID } });
    await prisma.$disconnect();
  });

  it('rejects malformed requests, bad origins, unknown matches, and invalid JWTs', async () => {
    const missingMatch = await expectUpgradeRejected(`${baseWsUrl}?since=0`);
    expect(missingMatch).toBe(400);

    const badSince = await expectUpgradeRejected(`${baseWsUrl}?matchId=${WS_MATCH_ID}&since=-5`);
    expect(badSince).toBe(400);

    const unknownMatch = await expectUpgradeRejected(`${baseWsUrl}?matchId=nonexistent&since=0`);
    expect(unknownMatch).toBe(404);

    const badOrigin = await expectUpgradeRejected(`${baseWsUrl}?matchId=${WS_MATCH_ID}&since=0`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(badOrigin).toBe(403);

    const invalidJwt = await expectUpgradeRejected(
      `${baseWsUrl}?matchId=${WS_MATCH_ID}&since=0&token=bad.token.value`
    );
    expect(invalidJwt).toBe(401);
  });

  it('delivers live committed balls to a single authenticated client and cleans up on close', async () => {
    const token = jwt.sign({ sub: 'fan-ws-1', role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    const { ws, messages } = await connectWs(
      `${baseWsUrl}?matchId=${WS_MATCH_ID}&since=0&token=${token}`
    );

    const result = await recordNextBall(
      WS_MATCH_ID,
      { runsScored: 4, commentary: 'Cracking cover drive' },
      prisma,
      (res) => wsServer.broadcastBall(formatBallEvent(res))
    );

    await waitForCount(messages, 1);
    expect(messages[0].type).toBe('ball');
    expect(messages[0].seq).toBe(result.ball.sequenceNumber);
    expect(messages[0].runsScored).toBe(4);

    ws.close();
    await new Promise((r) => setTimeout(r, 50));
    expect(wsServer.getStats().getRoomSize(WS_MATCH_ID)).toBe(0);
  });

  it('replays missed balls on reconnection without gaps or duplicates, followed by live balls', async () => {
    // Ball 1 already exists from previous test; record Ball 2 while connected
    const client1 = await connectWs(`${baseWsUrl}?matchId=${WS_MATCH_ID}&since=0`);
    await waitForCount(client1.messages, 1);

    await recordNextBall(
      WS_MATCH_ID,
      { runsScored: 1 },
      prisma,
      (res) => wsServer.broadcastBall(formatBallEvent(res))
    );
    await waitForCount(client1.messages, 2);
    const lastSeqBeforeDisconnect = client1.messages.at(-1).seq;
    expect(lastSeqBeforeDisconnect).toBe(2);

    // Simulate client disconnect
    client1.ws.close();
    await new Promise((r) => setTimeout(r, 40));

    // Generate balls 3, 4, 5 while disconnected
    for (let i = 0; i < 3; i++) {
      await recordNextBall(
        WS_MATCH_ID,
        { runsScored: i + 1 },
        prisma,
        (res) => wsServer.broadcastBall(formatBallEvent(res))
      );
    }

    // Reconnect with since=2
    const client2 = await connectWs(
      `${baseWsUrl}?matchId=${WS_MATCH_ID}&since=${lastSeqBeforeDisconnect}`
    );
    await waitForCount(client2.messages, 3);

    // Generate live ball 6 after reconnect
    await recordNextBall(
      WS_MATCH_ID,
      { runsScored: 6 },
      prisma,
      (res) => wsServer.broadcastBall(formatBallEvent(res))
    );
    await waitForCount(client2.messages, 4);

    expect(client2.messages.map((m) => m.seq)).toEqual([3, 4, 5, 6]);
    client2.ws.close();
  });

  it('handles a live ball arriving during historical replay without duplicates or gaps', async () => {
    const raceMatchId = `race-match-${Date.now()}`;
    let releaseReplay;
    const replayGate = new Promise((resolve) => {
      releaseReplay = resolve;
    });

    const raceServer = http.createServer();
    const raceWs = attachMatchWebSocketServer(raceServer, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
      findMatchById: async (id) => (id === raceMatchId ? { id } : null),
      getBallsSince: async (_matchId, sinceSeq) => {
        await replayGate;
        // Simulate DB returning balls 2, 3, AND 4 (already committed before query finished)
        return [2, 3, 4]
          .filter((seq) => seq > sinceSeq)
          .map((seq) => ({
            id: `b-${seq}`,
            matchId: raceMatchId,
            inningsNumber: 1,
            sequenceNumber: seq,
            overNumber: 0,
            ballNumber: seq,
            runsScored: 1,
            extraRuns: 0,
            extraType: null,
            isWicket: false,
            wicketType: null,
            isLegalDelivery: true,
            commentary: `Ball ${seq}`,
            createdAt: new Date().toISOString(),
          }));
      },
    });

    await new Promise((resolve) => raceServer.listen(0, '127.0.0.1', resolve));
    const { port } = raceServer.address();

    try {
      const { ws, messages } = await connectWs(
        `ws://127.0.0.1:${port}/ws?matchId=${raceMatchId}&since=1`
      );

      // Broadcast live ball 4 and ball 5 WHILE replay is still in-flight
      for (const seq of [4, 5]) {
        raceWs.broadcastBall(
          formatBallEvent({
            ball: {
              id: `b-${seq}`,
              matchId: raceMatchId,
              inningsNumber: 1,
              sequenceNumber: seq,
              overNumber: 0,
              ballNumber: seq,
              runsScored: 2,
              extraRuns: 0,
              extraType: null,
              isWicket: false,
              wicketType: null,
              isLegalDelivery: true,
              commentary: `Live ${seq}`,
              createdAt: new Date().toISOString(),
            },
          })
        );
      }

      // Now allow DB replay to complete
      releaseReplay();
      await waitForCount(messages, 4);

      // Must receive 2, 3, 4, 5 in exact order with NO duplicate 4
      expect(messages.map((m) => m.seq)).toEqual([2, 3, 4, 5]);
      ws.close();
    } finally {
      raceWs.close();
      await new Promise((resolve) => raceServer.close(resolve));
    }
  });

  it('broadcasts to 50 simultaneous clients in order within 1 second', async () => {
    const CLIENT_COUNT = 50;
    const latestSeqBefore = 6;

    const clients = await Promise.all(
      Array.from({ length: CLIENT_COUNT }, () =>
        connectWs(`${baseWsUrl}?matchId=${WS_MATCH_ID}&since=${latestSeqBefore}`)
      )
    );

    expect(wsServer.getStats().getRoomSize(WS_MATCH_ID)).toBe(CLIENT_COUNT);

    const startTime = Date.now();
    await recordNextBall(
      WS_MATCH_ID,
      { runsScored: 6, commentary: '50-client broadcast test' },
      prisma,
      (res) => wsServer.broadcastBall(formatBallEvent(res))
    );

    await Promise.all(clients.map((c) => waitForCount(c.messages, 1, 1000)));
    const elapsedMs = Date.now() - startTime;

    expect(elapsedMs).toBeLessThan(1000);
    for (const c of clients) {
      expect(c.messages[0].type).toBe('ball');
      expect(c.messages[0].seq).toBe(7);
      c.ws.close();
    }

    await new Promise((r) => setTimeout(r, 80));
    expect(wsServer.getStats().getRoomSize(WS_MATCH_ID)).toBe(0);
  });
});
