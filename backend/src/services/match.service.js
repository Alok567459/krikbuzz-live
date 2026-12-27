import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/appError.js';
import { lockAndScoreOverPredictions } from './prediction.service.js';
import {
  calculateRunRate,
  computeNextBallPosition,
  formatOvers,
  generateRealisticOutcome,
  isInningsComplete,
  isLegalDelivery,
} from './scoringEngine.js';

export const DEMO_MATCH_ID = 'demo';

/**
 * Ensures the always-live `demo` match and its first innings exist.
 */
export async function ensureDemoMatch(db = prisma) {
  const match = await db.match.upsert({
    where: { id: DEMO_MATCH_ID },
    update: {},
    create: {
      id: DEMO_MATCH_ID,
      title: 'IND vs AUS — Live Demo Match',
      teamA: 'IND',
      teamB: 'AUS',
      format: 'T20',
      oversLimit: 20,
      status: 'live',
      currentInnings: 1,
      isDemo: true,
    },
  });

  await db.innings.upsert({
    where: {
      matchId_inningsNumber: { matchId: DEMO_MATCH_ID, inningsNumber: 1 },
    },
    update: {},
    create: {
      matchId: DEMO_MATCH_ID,
      inningsNumber: 1,
      battingTeam: match.teamA,
      bowlingTeam: match.teamB,
    },
  });

  return match;
}

/**
 * Lists all matches with their innings scorecards.
 */
export async function listMatches(db = prisma) {
  return db.match.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      innings: {
        orderBy: { inningsNumber: 'asc' },
      },
    },
  });
}

/**
 * Fetches balls for a match with sequenceNumber > sinceSeq in ascending order.
 */
export async function getBallsSince(matchId, sinceSeq = 0, db = prisma) {
  const match = await db.match.findUnique({
    where: { id: matchId },
    select: { id: true },
  });

  if (!match) {
    throw new AppError(`Match "${matchId}" not found`, 404);
  }

  const balls = await db.ball.findMany({
    where: {
      matchId,
      sequenceNumber: { gt: sinceSeq },
    },
    orderBy: { sequenceNumber: 'asc' },
  });

  return { balls };
}

/**
 * Atomically records the next delivery for a match inside a Prisma transaction.
 * Guarantees strictly increasing, duplicate-free sequence numbers across innings
 * and updates innings/match state (including innings transitions).
 */
export async function recordNextBall(
  matchId,
  outcomeOverride = null,
  db = prisma,
  onBallCommitted = null
) {
  const outcome = outcomeOverride ?? generateRealisticOutcome();

  const result = await db.$transaction(async (tx) => {
    // Acquire a row-level lock on the match in PostgreSQL so concurrent
    // simulator ticks or admin simulate calls serialize cleanly on sequenceNumber.
    if (typeof tx.$executeRaw === 'function') {
      await tx.$executeRaw`SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE`;
    }

    const match = await tx.match.findUnique({
      where: { id: matchId },
    });

    if (!match) {
      throw new AppError(`Match "${matchId}" not found`, 404);
    }

    if (match.status === 'completed' && !match.isDemo) {
      throw new AppError('Match is already completed', 409);
    }

    const activeInningsNumber = match.currentInnings;
    let innings = await tx.innings.findUnique({
      where: {
        matchId_inningsNumber: {
          matchId,
          inningsNumber: activeInningsNumber,
        },
      },
    });

    if (!innings) {
      const isFirst = activeInningsNumber === 1;
      innings = await tx.innings.create({
        data: {
          matchId,
          inningsNumber: activeInningsNumber,
          battingTeam: isFirst ? match.teamA : match.teamB,
          bowlingTeam: isFirst ? match.teamB : match.teamA,
        },
      });
    }

    const lastBall = await tx.ball.findFirst({
      where: { matchId },
      orderBy: { sequenceNumber: 'desc' },
      select: { sequenceNumber: true },
    });

    const nextSequenceNumber = (lastBall?.sequenceNumber ?? 0) + 1;
    const legal = isLegalDelivery(outcome.extraType);
    const { overNumber, ballNumber } = computeNextBallPosition(innings.legalBalls);

    const runsScored = outcome.runsScored ?? 0;
    const extraRuns = outcome.extraRuns ?? 0;
    const isWicket = Boolean(outcome.isWicket);

    const ball = await tx.ball.create({
      data: {
        matchId,
        inningsNumber: activeInningsNumber,
        sequenceNumber: nextSequenceNumber,
        overNumber,
        ballNumber,
        runsScored,
        extraRuns,
        extraType: outcome.extraType ?? null,
        isWicket,
        wicketType: isWicket ? outcome.wicketType ?? 'caught' : null,
        isLegalDelivery: legal,
        commentary: outcome.commentary ?? null,
      },
    });

    const newTotalRuns = innings.totalRuns + runsScored + extraRuns;
    const newTotalWickets = innings.totalWickets + (isWicket ? 1 : 0);
    const newLegalBalls = innings.legalBalls + (legal ? 1 : 0);
    const newExtras = innings.extras + extraRuns;
    const newOvers = formatOvers(newLegalBalls);
    const newRunRate = calculateRunRate(newTotalRuns, newLegalBalls);

    const inningsEnded = isInningsComplete({
      totalWickets: newTotalWickets,
      legalBalls: newLegalBalls,
      totalRuns: newTotalRuns,
      oversLimit: match.oversLimit,
      targetRuns: activeInningsNumber === 2 ? match.targetRuns : null,
    });

    const updatedInnings = await tx.innings.update({
      where: { id: innings.id },
      data: {
        totalRuns: newTotalRuns,
        totalWickets: newTotalWickets,
        legalBalls: newLegalBalls,
        extras: newExtras,
        overs: newOvers,
        runRate: newRunRate,
        isCompleted: inningsEnded,
      },
    });

    const overCompleted = (legal && newLegalBalls % 6 === 0) || inningsEnded;
    const predictionScoring = await lockAndScoreOverPredictions(tx, {
      matchId,
      cycle: match.cycle ?? 1,
      currentCycleStartSeq: match.currentCycleStartSeq ?? 0,
      inningsNumber: activeInningsNumber,
      overNumber,
      overCompleted,
    });

    let updatedMatch = match;

    if (inningsEnded && activeInningsNumber === 1) {
      const targetRuns = newTotalRuns + 1;
      await tx.innings.upsert({
        where: {
          matchId_inningsNumber: { matchId, inningsNumber: 2 },
        },
        update: {
          battingTeam: match.teamB,
          bowlingTeam: match.teamA,
          totalRuns: 0,
          totalWickets: 0,
          legalBalls: 0,
          extras: 0,
          overs: '0.0',
          runRate: 0,
          isCompleted: false,
        },
        create: {
          matchId,
          inningsNumber: 2,
          battingTeam: match.teamB,
          bowlingTeam: match.teamA,
        },
      });

      updatedMatch = await tx.match.update({
        where: { id: matchId },
        data: {
          currentInnings: 2,
          targetRuns,
        },
      });
    } else if (inningsEnded && activeInningsNumber === 2) {
      if (match.isDemo) {
        // Keep the demo match running indefinitely while preserving monotonically increasing Ball.sequenceNumber
        await tx.innings.updateMany({
          where: { matchId },
          data: {
            totalRuns: 0,
            totalWickets: 0,
            legalBalls: 0,
            extras: 0,
            overs: '0.0',
            runRate: 0,
            isCompleted: false,
          },
        });

        updatedMatch = await tx.match.update({
          where: { id: matchId },
          data: {
            status: 'live',
            currentInnings: 1,
            targetRuns: null,
            cycle: { increment: 1 },
            currentCycleStartSeq: nextSequenceNumber,
          },
        });
      } else {
        updatedMatch = await tx.match.update({
          where: { id: matchId },
          data: { status: 'completed' },
        });
      }
    }

    return {
      ball,
      innings: updatedInnings,
      match: updatedMatch,
      inningsEnded,
      cycle: match.cycle ?? 1,
      predictionScoredCount: predictionScoring.scoredCount,
    };
  });

  if (typeof onBallCommitted === 'function') {
    onBallCommitted(result);
  }

  return result;
}

/**
 * Service layer for admin-controlled simulation (`POST /api/matches/:id/simulate`).
 */
export async function simulateStep(
  matchId,
  outcomeOverride = null,
  db = prisma,
  onBallCommitted = null
) {
  return recordNextBall(matchId, outcomeOverride, db, onBallCommitted);
}
