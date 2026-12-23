import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/appError.js';

export const PREDICTION_BUCKETS = ['0-5', '6-10', '11+'];
const PREDICTION_TYPE_OVER_RUNS = 'over_runs';

/**
 * Maps total runs in an over to its prediction bucket.
 * @param {number} runs
 * @returns {'0-5' | '6-10' | '11+'}
 */
export function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

/**
 * Calculates points for a predicted bucket against actual over runs.
 * - Exact match: 10 points ('won')
 * - Adjacent bucket: 3 points ('won')
 * - Non-adjacent: 0 points ('lost')
 */
export function scorePredictionBucket(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) {
    return { pointsAwarded: 0, status: 'lost', actualBucket };
  }

  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) {
    return { pointsAwarded: 10, status: 'won', actualBucket };
  }
  if (distance === 1) {
    return { pointsAwarded: 3, status: 'won', actualBucket };
  }
  return { pointsAwarded: 0, status: 'lost', actualBucket };
}

function formatPredictionDto(prediction) {
  return {
    id: prediction.id,
    userId: prediction.userId,
    matchId: prediction.matchId,
    cycle: prediction.cycle,
    innings: prediction.inningsNumber,
    over: prediction.overNumber,
    bucket: prediction.predictedValue,
    status: prediction.status,
    pointsAwarded: prediction.pointsAwarded,
    isLocked: prediction.isLocked,
    createdAt: prediction.createdAt,
  };
}

/**
 * Submits a fan's over-runs prediction inside a locked PostgreSQL transaction.
 * - Enforces authentication (userId from verified JWT)
 * - Rejects completed matches, invalid/completed innings, or already-started overs
 * - Enforces one prediction per user per over via DB unique constraint
 */
export async function submitPrediction(
  { userId, matchId, innings: inningsNumber, over: overNumber, bucket },
  db = prisma
) {
  return db.$transaction(async (tx) => {
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE`;
    }

    const match = await tx.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(`Match "${matchId}" not found`, 404);
    }

    if (match.status === 'completed') {
      throw new AppError('Match is already completed', 409);
    }

    if (inningsNumber < match.currentInnings || inningsNumber > 2) {
      throw new AppError('Cannot predict on a completed or invalid innings', 409);
    }

    if (overNumber < 0 || overNumber >= match.oversLimit) {
      throw new AppError(`Over must be between 0 and ${match.oversLimit - 1}`, 400);
    }

    if (inningsNumber === match.currentInnings) {
      const currentInnings = await tx.innings.findUnique({
        where: {
          matchId_inningsNumber: { matchId, inningsNumber },
        },
      });

      if (currentInnings?.isCompleted) {
        throw new AppError('Innings is already completed', 409);
      }

      if (currentInnings && currentInnings.legalBalls > overNumber * 6) {
        throw new AppError('Over has already started or completed', 409);
      }

      const existingBallInOver = await tx.ball.findFirst({
        where: {
          matchId,
          inningsNumber,
          overNumber,
          sequenceNumber: { gt: match.currentCycleStartSeq ?? 0 },
        },
        select: { id: true },
      });

      if (existingBallInOver) {
        throw new AppError('Over has already started; predictions are locked', 409);
      }
    }

    try {
      const prediction = await tx.prediction.create({
        data: {
          userId,
          matchId,
          cycle: match.cycle ?? 1,
          inningsNumber,
          overNumber,
          predictionType: PREDICTION_TYPE_OVER_RUNS,
          predictedValue: bucket,
          status: 'pending',
          pointsAwarded: 0,
          isLocked: false,
        },
      });

      return { prediction: formatPredictionDto(prediction) };
    } catch (err) {
      if (err?.code === 'P2002') {
        throw new AppError('Prediction already submitted for this over', 409);
      }
      throw err;
    }
  });
}

/**
 * Locks predictions for an over once its first ball is bowled,
 * and scores pending predictions once the over completes.
 * Must be called inside the `recordNextBall` transaction.
 */
export async function lockAndScoreOverPredictions(
  tx,
  {
    matchId,
    cycle = 1,
    currentCycleStartSeq = 0,
    inningsNumber,
    overNumber,
    overCompleted,
  }
) {
  // Lock all unlocked predictions for this over as soon as it starts
  await tx.prediction.updateMany({
    where: {
      matchId,
      cycle,
      inningsNumber,
      overNumber,
      predictionType: PREDICTION_TYPE_OVER_RUNS,
      isLocked: false,
    },
    data: { isLocked: true },
  });

  if (!overCompleted) {
    return { scoredCount: 0 };
  }

  const pendingPredictions = await tx.prediction.findMany({
    where: {
      matchId,
      cycle,
      inningsNumber,
      overNumber,
      predictionType: PREDICTION_TYPE_OVER_RUNS,
      status: 'pending',
    },
  });

  if (pendingPredictions.length === 0) {
    return { scoredCount: 0 };
  }

  const overBalls = await tx.ball.findMany({
    where: {
      matchId,
      inningsNumber,
      overNumber,
      sequenceNumber: { gt: currentCycleStartSeq },
    },
    select: { runsScored: true, extraRuns: true },
  });

  const actualRuns = overBalls.reduce(
    (sum, b) => sum + (b.runsScored ?? 0) + (b.extraRuns ?? 0),
    0
  );

  let scoredCount = 0;
  for (const pred of pendingPredictions) {
    const { pointsAwarded, status } = scorePredictionBucket(pred.predictedValue, actualRuns);

    // Guard with status: 'pending' so a prediction can never be scored twice
    const updated = await tx.prediction.updateMany({
      where: { id: pred.id, status: 'pending' },
      data: {
        status,
        pointsAwarded,
        isLocked: true,
      },
    });
    scoredCount += updated.count;
  }

  return { scoredCount, actualRuns };
}

/**
 * Lists a user's predictions for a match.
 */
export async function getUserMatchPredictions(userId, matchId, db = prisma) {
  const predictions = await db.prediction.findMany({
    where: { userId, matchId },
    orderBy: [{ inningsNumber: 'desc' }, { overNumber: 'desc' }, { createdAt: 'desc' }],
  });

  return { predictions: predictions.map(formatPredictionDto) };
}

/**
 * Computes the match leaderboard from settled/pending predictions.
 * Never exposes private user fields (email, passwordHash).
 */
export async function getMatchLeaderboard(matchId, db = prisma) {
  const match = await db.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new AppError(`Match "${matchId}" not found`, 404);
  }

  const predictions = await db.prediction.findMany({
    where: { matchId },
    select: {
      userId: true,
      pointsAwarded: true,
      status: true,
      user: {
        select: { id: true, name: true },
      },
    },
  });

  const byUser = new Map();
  for (const p of predictions) {
    const entry = byUser.get(p.userId) ?? {
      userId: p.userId,
      name: p.user.name,
      totalPoints: 0,
      predictionsCount: 0,
      exactHits: 0,
    };

    entry.totalPoints += p.pointsAwarded;
    entry.predictionsCount += 1;
    if (p.pointsAwarded === 10) {
      entry.exactHits += 1;
    }
    byUser.set(p.userId, entry);
  }

  const leaderboard = [...byUser.values()]
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.exactHits !== a.exactHits) return b.exactHits - a.exactHits;
      return a.name.localeCompare(b.name);
    })
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry,
    }));

  return { leaderboard };
}
