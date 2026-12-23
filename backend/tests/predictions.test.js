import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { recordNextBall } from '../src/services/match.service.js';
import {
  getBucketForRuns,
  scorePredictionBucket,
} from '../src/services/prediction.service.js';

const env = loadEnv();
const app = createApp({
  frontendUrl: env.FRONTEND_URL,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: '1h',
  nodeEnv: 'test',
});

const PRED_MATCH_ID = `pred-match-${Date.now()}`;
const USER1_EMAIL = `pred.user1.${Date.now()}@example.com`;
const USER2_EMAIL = `pred.user2.${Date.now()}@example.com`;

describe('Predictions & Leaderboard (PostgreSQL)', () => {
  let user1;
  let user2;
  let token1;
  let token2;

  beforeAll(async () => {
    const hash = await bcrypt.hash('TestPassword@123', 10);
    user1 = await prisma.user.create({
      data: { name: 'Fan One', email: USER1_EMAIL, passwordHash: hash, role: 'fan' },
    });
    user2 = await prisma.user.create({
      data: { name: 'Fan Two', email: USER2_EMAIL, passwordHash: hash, role: 'fan' },
    });

    token1 = jwt.sign({ sub: user1.id, role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });
    token2 = jwt.sign({ sub: user2.id, role: 'fan' }, env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: '1h',
    });

    await prisma.match.create({
      data: {
        id: PRED_MATCH_ID,
        title: 'Prediction Test Match',
        teamA: 'IND',
        teamB: 'SA',
        format: 'T2',
        oversLimit: 2,
        status: 'live',
        currentInnings: 1,
      },
    });
    await prisma.innings.create({
      data: {
        matchId: PRED_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'SA',
      },
    });
  });

  afterAll(async () => {
    await prisma.match.deleteMany({ where: { id: PRED_MATCH_ID } });
    await prisma.user.deleteMany({ where: { id: { in: [user1.id, user2.id] } } });
    await prisma.$disconnect();
  });

  it('maps boundary values accurately across all three buckets and scoring tiers', () => {
    expect(getBucketForRuns(0)).toBe('0-5');
    expect(getBucketForRuns(5)).toBe('0-5');
    expect(getBucketForRuns(6)).toBe('6-10');
    expect(getBucketForRuns(10)).toBe('6-10');
    expect(getBucketForRuns(11)).toBe('11+');
    expect(getBucketForRuns(24)).toBe('11+');

    // Exact match -> 10 pts
    expect(scorePredictionBucket('0-5', 5)).toEqual({
      pointsAwarded: 10,
      status: 'won',
      actualBucket: '0-5',
    });
    expect(scorePredictionBucket('6-10', 6)).toEqual({
      pointsAwarded: 10,
      status: 'won',
      actualBucket: '6-10',
    });
    expect(scorePredictionBucket('11+', 11)).toEqual({
      pointsAwarded: 10,
      status: 'won',
      actualBucket: '11+',
    });

    // Adjacent -> 3 pts
    expect(scorePredictionBucket('0-5', 6).pointsAwarded).toBe(3);
    expect(scorePredictionBucket('6-10', 5).pointsAwarded).toBe(3);
    expect(scorePredictionBucket('6-10', 11).pointsAwarded).toBe(3);
    expect(scorePredictionBucket('11+', 10).pointsAwarded).toBe(3);

    // Non-adjacent -> 0 pts
    expect(scorePredictionBucket('0-5', 11)).toEqual({
      pointsAwarded: 0,
      status: 'lost',
      actualBucket: '11+',
    });
    expect(scorePredictionBucket('11+', 0)).toEqual({
      pointsAwarded: 0,
      status: 'lost',
      actualBucket: '0-5',
    });
  });

  it('requires authentication and rejects duplicate concurrent predictions for the same over', async () => {
    const unauth = await request(app)
      .post(`/api/matches/${PRED_MATCH_ID}/predictions`)
      .send({ innings: 1, over: 0, bucket: '6-10' });
    expect(unauth.status).toBe(401);

    // 5 concurrent submissions by user1 for innings 1, over 0 -> only 1 succeeds
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/matches/${PRED_MATCH_ID}/predictions`)
          .set('Authorization', `Bearer ${token1}`)
          .send({ innings: 1, over: 0, bucket: '6-10' })
      )
    );

    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    expect(created).toHaveLength(1);
    expect(conflicts).toHaveLength(4);

    // User 2 predicts '0-5' for innings 1, over 0
    const user2Res = await request(app)
      .post(`/api/matches/${PRED_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${token2}`)
      .send({ innings: 1, over: 0, bucket: '0-5' });
    expect(user2Res.status).toBe(201);
  });

  it('locks predictions when the over starts and scores only after the over completes', async () => {
    // Bowl 1 wide -> over 0 has started even though legalBalls is still 0
    await recordNextBall(PRED_MATCH_ID, {
      runsScored: 0,
      extraRuns: 1,
      extraType: 'wide',
    });

    // Late prediction for over 0 must be rejected (locked)
    const lateRes = await request(app)
      .post(`/api/matches/${PRED_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ innings: 1, over: 0, bucket: '11+' });
    expect(lateRes.status).toBe(409);

    // Bowl 5 legal balls of 1 run each (total in over 0 so far = 6 runs)
    for (let i = 0; i < 5; i++) {
      await recordNextBall(PRED_MATCH_ID, { runsScored: 1 });
    }

    // Over 0 is NOT complete yet (5 legal balls) -> predictions must still be pending & locked
    const midOverPreds = await prisma.prediction.findMany({
      where: { matchId: PRED_MATCH_ID, inningsNumber: 1, overNumber: 0 },
    });
    expect(midOverPreds.every((p) => p.isLocked === true && p.status === 'pending')).toBe(true);

    // 6th legal ball: 2 runs -> total runs in over 0 = 1 (wide) + 5 + 2 = 8 ('6-10')
    await recordNextBall(PRED_MATCH_ID, { runsScored: 2 });

    const u1Pred = await prisma.prediction.findFirst({
      where: { userId: user1.id, matchId: PRED_MATCH_ID, inningsNumber: 1, overNumber: 0 },
    });
    const u2Pred = await prisma.prediction.findFirst({
      where: { userId: user2.id, matchId: PRED_MATCH_ID, inningsNumber: 1, overNumber: 0 },
    });

    expect(u1Pred.status).toBe('won');
    expect(u1Pred.pointsAwarded).toBe(10); // Exact '6-10'
    expect(u2Pred.status).toBe('won');
    expect(u2Pred.pointsAwarded).toBe(3); // Adjacent '0-5'
  });

  it('supports innings transitions and updates the leaderboard without exposing private user data', async () => {
    // Allow predicting Innings 2 Over 0 before Innings 2 starts
    const inn2Pred = await request(app)
      .post(`/api/matches/${PRED_MATCH_ID}/predictions`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ innings: 2, over: 0, bucket: '11+' });
    expect(inn2Pred.status).toBe(201);

    // Complete Innings 1 (over 1: 6 balls of 1 run) -> transitions to Innings 2
    for (let i = 0; i < 6; i++) {
      await recordNextBall(PRED_MATCH_ID, { runsScored: 1 });
    }

    // Bowl Innings 2 Over 0: 6 balls of 2 runs = 12 runs ('11+')
    for (let i = 0; i < 6; i++) {
      await recordNextBall(PRED_MATCH_ID, { runsScored: 2 });
    }

    const lbRes = await request(app).get(`/api/matches/${PRED_MATCH_ID}/leaderboard`);
    expect(lbRes.status).toBe(200);
    expect(lbRes.body.leaderboard).toEqual([
      {
        rank: 1,
        userId: user1.id,
        name: 'Fan One',
        totalPoints: 20,
        predictionsCount: 2,
        exactHits: 2,
      },
      {
        rank: 2,
        userId: user2.id,
        name: 'Fan Two',
        totalPoints: 3,
        predictionsCount: 1,
        exactHits: 0,
      },
    ]);
    expect(lbRes.body.leaderboard[0]).not.toHaveProperty('email');
    expect(lbRes.body.leaderboard[0]).not.toHaveProperty('passwordHash');
  });
});
