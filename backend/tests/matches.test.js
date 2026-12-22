import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { recordNextBall } from '../src/services/match.service.js';
import {
  isDemoSimulatorRunning,
  startDemoSimulator,
  stopDemoSimulator,
} from '../src/simulator/demoSimulator.js';

const env = loadEnv();
const app = createApp({
  frontendUrl: env.FRONTEND_URL,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: '1h',
  nodeEnv: 'test',
});

const TEST_MATCH_ID = `test-match-${Date.now()}`;
const TEST_DEMO_MATCH_ID = `test-demo-${Date.now()}`;

describe('Matches, Ball Persistence, Sequence Ordering & Simulator (PostgreSQL)', () => {
  beforeAll(async () => {
    await prisma.match.create({
      data: {
        id: TEST_MATCH_ID,
        title: 'Test 1-Over Match',
        teamA: 'IND',
        teamB: 'ENG',
        format: 'T1',
        oversLimit: 1,
        status: 'live',
        currentInnings: 1,
        isDemo: false,
      },
    });

    await prisma.innings.create({
      data: {
        matchId: TEST_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'ENG',
      },
    });

    await prisma.match.create({
      data: {
        id: TEST_DEMO_MATCH_ID,
        title: 'Endless Demo Test Match',
        teamA: 'IND',
        teamB: 'AUS',
        format: 'T1',
        oversLimit: 1,
        status: 'live',
        currentInnings: 1,
        isDemo: true,
      },
    });

    await prisma.innings.create({
      data: {
        matchId: TEST_DEMO_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'AUS',
      },
    });
  });

  afterAll(async () => {
    stopDemoSimulator();
    await prisma.match.deleteMany({
      where: { id: { in: [TEST_MATCH_ID, TEST_DEMO_MATCH_ID] } },
    });
    await prisma.$disconnect();
  });

  it('persists balls with strictly increasing sequence numbers across innings transitions', async () => {
    // Bowl 1 wide (illegal) + 6 legal balls to complete 1-over Innings 1
    const wideRes = await recordNextBall(TEST_MATCH_ID, {
      runsScored: 0,
      extraRuns: 1,
      extraType: 'wide',
      isWicket: false,
      commentary: 'Wide test',
    });
    expect(wideRes.ball.sequenceNumber).toBe(1);
    expect(wideRes.ball.isLegalDelivery).toBe(false);
    expect(wideRes.innings.legalBalls).toBe(0);
    expect(wideRes.innings.overs).toBe('0.0');

    for (let i = 0; i < 6; i++) {
      await recordNextBall(TEST_MATCH_ID, {
        runsScored: i === 0 ? 4 : 1,
        extraRuns: 0,
        extraType: null,
        isWicket: false,
        commentary: `Legal ball ${i + 1}`,
      });
    }

    const matchAfterInnings1 = await prisma.match.findUnique({
      where: { id: TEST_MATCH_ID },
      include: { innings: { orderBy: { inningsNumber: 'asc' } } },
    });

    // Total runs in innings 1: 1 (wide) + 4 + 1*5 = 10 -> targetRuns = 11
    expect(matchAfterInnings1.currentInnings).toBe(2);
    expect(matchAfterInnings1.targetRuns).toBe(11);
    expect(matchAfterInnings1.innings[0].overs).toBe('1.0');
    expect(matchAfterInnings1.innings[0].isCompleted).toBe(true);

    // Next ball should be in Innings 2 with sequenceNumber = 8 (continuous across innings!)
    const innings2Ball = await recordNextBall(TEST_MATCH_ID, {
      runsScored: 6,
      extraRuns: 0,
      extraType: null,
      isWicket: false,
      commentary: 'Innings 2 opener six',
    });

    expect(innings2Ball.ball.inningsNumber).toBe(2);
    expect(innings2Ball.ball.sequenceNumber).toBe(8);
    expect(innings2Ball.innings.totalRuns).toBe(6);
    expect(innings2Ball.innings.overs).toBe('0.1');
  });

  it('supports GET /api/matches and GET /api/matches/:id/balls?since=<seq> in ascending order', async () => {
    const matchesRes = await request(app).get('/api/matches');
    expect(matchesRes.status).toBe(200);
    expect(Array.isArray(matchesRes.body.matches)).toBe(true);
    expect(matchesRes.body.matches.some((m) => m.id === TEST_MATCH_ID)).toBe(true);

    const ballsRes = await request(app).get(`/api/matches/${TEST_MATCH_ID}/balls?since=5`);
    expect(ballsRes.status).toBe(200);
    expect(Array.isArray(ballsRes.body.balls)).toBe(true);
    expect(ballsRes.body.balls.map((b) => b.sequenceNumber)).toEqual([6, 7, 8]);

    const notFoundRes = await request(app).get('/api/matches/non-existent-id/balls?since=0');
    expect(notFoundRes.status).toBe(404);
  });

  it('enforces admin-only access on POST /api/matches/:id/simulate', async () => {
    const fanToken = jwt.sign({ sub: 'fan-1', role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });
    const adminToken = jwt.sign({ sub: 'admin-1', role: 'admin' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    const unauthRes = await request(app).post(`/api/matches/${TEST_MATCH_ID}/simulate`);
    expect(unauthRes.status).toBe(401);

    const fanRes = await request(app)
      .post(`/api/matches/${TEST_MATCH_ID}/simulate`)
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fanRes.status).toBe(403);

    const adminRes = await request(app)
      .post(`/api/matches/${TEST_MATCH_ID}/simulate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ runsScored: 2 });
    expect(adminRes.status).toBe(201);
    expect(adminRes.body.ball.sequenceNumber).toBe(9);
  });

  it('keeps demo match running continuously across innings cycles without duplicate sequences', async () => {
    // Bowl 6 balls in innings 1 + 2 sixes in innings 2 (chasing 7) -> resets to innings 1
    for (let i = 0; i < 6; i++) {
      await recordNextBall(TEST_DEMO_MATCH_ID, { runsScored: 1 });
    }
    await recordNextBall(TEST_DEMO_MATCH_ID, { runsScored: 6 });
    const cycleReset = await recordNextBall(TEST_DEMO_MATCH_ID, { runsScored: 1 });

    expect(cycleReset.ball.sequenceNumber).toBe(8);
    expect(cycleReset.match.currentInnings).toBe(1);
    expect(cycleReset.match.status).toBe('live');

    const nextCycleBall = await recordNextBall(TEST_DEMO_MATCH_ID, { runsScored: 4 });
    expect(nextCycleBall.ball.sequenceNumber).toBe(9);
    expect(nextCycleBall.ball.inningsNumber).toBe(1);
  });

  it('runs demo simulator as a singleton and generates ticks continuously', async () => {
    let ticks = 0;
    const first = await startDemoSimulator({
      intervalMs: 50,
      ensureMatch: async () => {},
      onBall: async () => {
        ticks += 1;
      },
    });
    expect(first.started).toBe(true);
    expect(isDemoSimulatorRunning()).toBe(true);

    const second = await startDemoSimulator({
      intervalMs: 50,
      ensureMatch: async () => {},
      onBall: async () => {},
    });
    expect(second.started).toBe(false);
    expect(second.alreadyRunning).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 140));
    stopDemoSimulator();
    expect(isDemoSimulatorRunning()).toBe(false);
    expect(ticks).toBeGreaterThanOrEqual(2);
  });
});
