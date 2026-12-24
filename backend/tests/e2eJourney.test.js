import http from 'node:http';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { createAsyncBallCommentaryHandler } from '../src/services/ai.service.js';
import { createChatService } from '../src/services/chat.service.js';
import { recordNextBall } from '../src/services/match.service.js';
import {
  attachMatchWebSocketServer,
  formatBallEvent,
} from '../src/websocket/matchSocket.js';

const env = loadEnv();
const E2E_MATCH_ID = `e2e-match-${Date.now()}`;
const E2E_EMAIL = `e2e.fan.${Date.now()}@example.com`;

describe('End-to-End Full-Stack User Journey (10 Steps)', () => {
  let app;
  let server;
  let wsServer;
  let baseWsUrl;
  let createdUserId;

  beforeAll(async () => {
    await prisma.match.create({
      data: {
        id: E2E_MATCH_ID,
        title: 'IND vs AUS — E2E Match',
        teamA: 'IND',
        teamB: 'AUS',
        format: 'T20',
        oversLimit: 20,
        status: 'live',
        currentInnings: 1,
      },
    });
    await prisma.innings.create({
      data: {
        matchId: E2E_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'AUS',
      },
    });

    const handleCommentary = createAsyncBallCommentaryHandler({
      db: prisma,
      onCommentaryReady: (evt) => wsServer?.broadcastCommentary(evt),
    });

    const onBallCommitted = (result) => {
      wsServer?.broadcastBall(formatBallEvent(result));
      void handleCommentary(result.ball);
    };

    const chatService = createChatService({
      db: prisma,
      onChatCommitted: (chatDto) => wsServer?.broadcastChat(chatDto),
    });

    app = createApp({
      frontendUrl: env.FRONTEND_URL,
      jwtSecret: env.JWT_SECRET,
      jwtExpiresIn: '1h',
      nodeEnv: 'test',
      chatService,
      onBallCommitted,
      onChatCommitted: (chatDto) => wsServer?.broadcastChat(chatDto),
    });

    server = http.createServer(app);
    wsServer = attachMatchWebSocketServer(server, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
      onChatMessage: (payload) => chatService.postMessage(payload),
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseWsUrl = `ws://127.0.0.1:${port}/ws`;
  });

  afterAll(async () => {
    wsServer.close();
    await new Promise((resolve) => server.close(resolve));
    await prisma.match.deleteMany({ where: { id: E2E_MATCH_ID } });
    if (createdUserId) {
      await prisma.user.deleteMany({ where: { id: createdUserId } });
    }
    await prisma.$disconnect();
  });

  it('completes the 10-step user journey from signup to AI Q&A and logout', async () => {
    // 1. User signs up
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Journey Fan',
      email: E2E_EMAIL,
      password: 'fan12345',
    });
    expect(signupRes.status).toBe(201);
    createdUserId = signupRes.body.user.id;

    // 2. Logs in
    const loginRes = await request(app).post('/api/auth/login').send({
      email: E2E_EMAIL,
      password: 'fan12345',
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token;
    expect(typeof token).toBe('string');

    // 3. Opens the match & connects WebSocket
    const matchesRes = await request(app).get('/api/matches');
    expect(matchesRes.status).toBe(200);
    expect(matchesRes.body.matches.some((m) => m.id === E2E_MATCH_ID)).toBe(true);

    const events1 = [];
    const ws1 = new WebSocket(`${baseWsUrl}?matchId=${E2E_MATCH_ID}&since=0&token=${token}`);
    ws1.on('message', (raw) => events1.push(JSON.parse(raw.toString('utf8'))));
    await new Promise((resolve) => ws1.once('open', resolve));

    // 4. Watches live deliveries (ball 1 & 2 in over 0)
    await recordNextBall(E2E_MATCH_ID, { runsScored: 4 }, prisma, (res) => {
      wsServer.broadcastBall(formatBallEvent(res));
    });
    await recordNextBall(E2E_MATCH_ID, { runsScored: 1 }, prisma, (res) => {
      wsServer.broadcastBall(formatBallEvent(res));
    });

    const waitStart1 = Date.now();
    while (events1.filter((e) => e.type === 'ball').length < 2 && Date.now() - waitStart1 < 2000) {
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(events1.filter((e) => e.type === 'ball').map((e) => e.seq)).toEqual([1, 2]);

    // 5. Disconnects and reconnects after balls 3 & 4
    ws1.close();
    await new Promise((r) => setTimeout(r, 40));

    await recordNextBall(E2E_MATCH_ID, { runsScored: 2 }, prisma, (res) => {
      wsServer.broadcastBall(formatBallEvent(res));
    });
    await recordNextBall(E2E_MATCH_ID, { runsScored: 1 }, prisma, (res) => {
      wsServer.broadcastBall(formatBallEvent(res));
    });

    const events2 = [];
    const ws2 = new WebSocket(`${baseWsUrl}?matchId=${E2E_MATCH_ID}&since=2&token=${token}`);
    ws2.on('message', (raw) => events2.push(JSON.parse(raw.toString('utf8'))));
    await new Promise((resolve) => ws2.once('open', resolve));

    const waitStart2 = Date.now();
    while (events2.filter((e) => e.type === 'ball').length < 2 && Date.now() - waitStart2 < 2000) {
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(events2.filter((e) => e.type === 'ball').map((e) => e.seq)).toEqual([3, 4]);

    // 6. Submits a prediction for Over 1 (upcoming over) & completes Over 0 + Over 1
    const predRes = await request(app)
      .post(`/api/matches/${E2E_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(predRes.status).toBe(201);

    // Finish Over 0 (balls 5, 6) + Over 1 (6 balls of 1 run = 6 runs -> exact '6-10'!)
    for (let i = 0; i < 8; i++) {
      await recordNextBall(E2E_MATCH_ID, { runsScored: 1 }, prisma, (res) => {
        wsServer.broadcastBall(formatBallEvent(res));
      });
    }

    // 7. Views the leaderboard
    const lbRes = await request(app).get(`/api/matches/${E2E_MATCH_ID}/leaderboard`);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard[0]).toMatchObject({
      rank: 1,
      userId: createdUserId,
      name: 'Journey Fan',
      totalPoints: 10,
      exactHits: 1,
    });

    // 8. Sends a chat message and receives WS broadcast
    const chatRes = await request(app)
      .post(`/api/matches/${E2E_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'Awesome match!' });
    expect(chatRes.status).toBe(201);

    const waitChat = Date.now();
    while (!events2.some((e) => e.type === 'chat') && Date.now() - waitChat < 2000) {
      await new Promise((r) => setTimeout(r, 15));
    }
    expect(events2.some((e) => e.type === 'chat' && e.text === 'Awesome match!')).toBe(true);

    // 9. Asks an AI question
    const aiRes = await request(app)
      .post(`/api/matches/${E2E_MATCH_ID}/ask`)
      .send({ question: 'What is the current score?' });
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.answer).toContain('16/0');

    // 10. Logs out (clears client token -> protected calls fail with 401)
    ws2.close();
    const afterLogoutRes = await request(app)
      .post(`/api/matches/${E2E_MATCH_ID}/chat`)
      .send({ text: 'Should fail without token' });
    expect(afterLogoutRes.status).toBe(401);
  });
});
