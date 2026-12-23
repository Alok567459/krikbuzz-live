import http from 'node:http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { createUserChatRateLimiter } from '../src/middleware/rateLimit.js';
import { createChatService } from '../src/services/chat.service.js';
import { moderateChatMessage } from '../src/services/moderation.service.js';
import { attachMatchWebSocketServer } from '../src/websocket/matchSocket.js';

const env = loadEnv();
const CHAT_MATCH_ID = `chat-match-${Date.now()}`;
const USER_A_EMAIL = `chat.a.${Date.now()}@example.com`;
const USER_B_EMAIL = `chat.b.${Date.now()}@example.com`;

describe('Real-Time Fan Chat & AI Moderation (PostgreSQL + WS)', () => {
  let server;
  let wsServer;
  let app;
  let baseWsUrl;
  let userA;
  let userB;
  let tokenA;
  let tokenB;

  beforeAll(async () => {
    const hash = await bcrypt.hash('TestPassword@123', 10);
    userA = await prisma.user.create({
      data: { name: 'Chat Fan A', email: USER_A_EMAIL, passwordHash: hash, role: 'fan' },
    });
    userB = await prisma.user.create({
      data: { name: 'Chat Fan B', email: USER_B_EMAIL, passwordHash: hash, role: 'fan' },
    });

    tokenA = jwt.sign({ sub: userA.id, role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });
    tokenB = jwt.sign({ sub: userB.id, role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    await prisma.match.create({
      data: {
        id: CHAT_MATCH_ID,
        title: 'Chat Test Match',
        teamA: 'IND',
        teamB: 'AUS',
        format: 'T20',
        oversLimit: 20,
        status: 'live',
        currentInnings: 1,
      },
    });

    const chatService = createChatService({
      db: prisma,
      rateLimiter: createUserChatRateLimiter({ maxMessages: 5, windowMs: 10000 }),
      moderator: (text) => moderateChatMessage(text, { apiKey: '' }),
      onChatCommitted: (chatDto) => wsServer?.broadcastChat(chatDto),
    });

    app = createApp({
      frontendUrl: env.FRONTEND_URL,
      jwtSecret: env.JWT_SECRET,
      jwtExpiresIn: '1h',
      nodeEnv: 'test',
      chatService,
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
    await prisma.match.deleteMany({ where: { id: CHAT_MATCH_ID } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests with 401 and invalid text with 400', async () => {
    const unauth = await request(app)
      .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
      .send({ text: 'Hello!' });
    expect(unauth.status).toBe(401);

    const empty = await request(app)
      .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ text: '   ' });
    expect(empty.status).toBe(400);

    const oversized = await request(app)
      .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ text: 'a'.repeat(501) });
    expect(oversized.status).toBe(400);
  });

  it('persists normal messages, returns history, and broadcasts over WebSocket', async () => {
    const received = [];
    const ws = new WebSocket(`${baseWsUrl}?matchId=${CHAT_MATCH_ID}&since=0`);
    ws.on('message', (raw) => received.push(JSON.parse(raw.toString('utf8'))));
    await new Promise((resolve) => ws.once('open', resolve));

    const postRes = await request(app)
      .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ text: 'What a six!' });

    expect(postRes.status).toBe(201);
    expect(postRes.body.message).toMatchObject({
      matchId: CHAT_MATCH_ID,
      userId: userA.id,
      userName: 'Chat Fan A',
      text: 'What a six!',
    });

    // Wait for WS broadcast
    const start = Date.now();
    while (received.length < 1 && Date.now() - start < 2000) {
      await new Promise((r) => setTimeout(r, 15));
    }

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      type: 'chat',
      id: postRes.body.message.id,
      userName: 'Chat Fan A',
      text: 'What a six!',
    });

    const histRes = await request(app).get(`/api/matches/${CHAT_MATCH_ID}/chat?limit=20`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.messages.some((m) => m.id === postRes.body.message.id)).toBe(true);

    ws.close();
  });

  it('rejects abusive messages with 422 and fails safely when Gemini is unavailable', async () => {
    const abusiveRes = await request(app)
      .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ text: 'You are an asshole, kill you' });

    expect(abusiveRes.status).toBe(422);

    // Mock Gemini returning allowed: false
    const aiRejected = await moderateChatMessage('subtle hate speech', {
      apiKey: 'fake-key-for-test',
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: '{"allowed": false, "reason": "Hateful content"}' }],
              },
            },
          ],
        }),
      }),
    });
    expect(aiRejected.allowed).toBe(false);
    expect(aiRejected.provider).toBe('gemini');

    // Mock Gemini failing -> fails safely and allows normal cricket chat
    const aiFallback = await moderateChatMessage('Come on India, need a boundary!', {
      apiKey: 'fake-key-for-test',
      fetchImpl: async () => {
        throw new Error('Network error');
      },
    });
    expect(aiFallback.allowed).toBe(true);
    expect(aiFallback.provider).toBe('fallback');
  });

  it('enforces max 5 messages per 10s under concurrent requests', async () => {
    // User B has not sent any messages yet; send 8 concurrent requests
    const responses = await Promise.all(
      Array.from({ length: 8 }, (_, idx) =>
        request(app)
          .post(`/api/matches/${CHAT_MATCH_ID}/chat`)
          .set('Authorization', `Bearer ${tokenB}`)
          .send({ text: `Great shot #${idx + 1}!` })
      )
    );

    const created = responses.filter((r) => r.status === 201);
    const rateLimited = responses.filter((r) => r.status === 429);

    expect(created).toHaveLength(5);
    expect(rateLimited).toHaveLength(3);
  });
});
