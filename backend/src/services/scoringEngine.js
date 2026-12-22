/**
 * Pure cricket scoring engine functions.
 * Independent of Express, Prisma, and WebSocket layers.
 */

const ILLEGAL_EXTRA_TYPES = new Set(['wide', 'no_ball']);

/**
 * Determines whether a delivery counts as a legal ball in the over.
 * Wides and no-balls are NOT legal deliveries; byes, leg-byes, and normal balls ARE legal.
 * @param {string | null | undefined} extraType
 * @returns {boolean}
 */
export function isLegalDelivery(extraType) {
  if (!extraType) return true;
  return !ILLEGAL_EXTRA_TYPES.has(extraType);
}

/**
 * Formats legal ball count into standard cricket overs notation (e.g., 33 -> "5.3").
 * Never uses decimal division.
 * @param {number} legalBalls
 * @returns {string}
 */
export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInCurrentOver = safeBalls % 6;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

/**
 * Calculates current run rate (runs per over) using legal deliveries only.
 * @param {number} totalRuns
 * @param {number} legalBalls
 * @returns {number}
 */
export function calculateRunRate(totalRuns, legalBalls) {
  if (legalBalls <= 0) return 0;
  return Number(((totalRuns * 6) / legalBalls).toFixed(2));
}

/**
 * Computes the overNumber (0-indexed) and ballNumber (1..6) for the next delivery
 * based on legal deliveries bowled so far in the innings.
 * @param {number} legalBallsSoFar
 * @returns {{ overNumber: number, ballNumber: number }}
 */
export function computeNextBallPosition(legalBallsSoFar) {
  const safeBalls = Math.max(0, Math.floor(legalBallsSoFar));
  return {
    overNumber: Math.floor(safeBalls / 6),
    ballNumber: (safeBalls % 6) + 1,
  };
}

/**
 * Calculates complete innings summary statistics from an ordered list of ball events.
 * @param {Array<{
 *   runsScored?: number,
 *   extraRuns?: number,
 *   extraType?: string | null,
 *   isWicket?: boolean,
 *   isLegalDelivery?: boolean
 * }>} balls
 */
export function calculateInningsScore(balls) {
  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let extras = 0;
  let fours = 0;
  let sixes = 0;

  for (const ball of balls) {
    const runsScored = ball.runsScored ?? 0;
    const extraRuns = ball.extraRuns ?? 0;
    const legal =
      typeof ball.isLegalDelivery === 'boolean'
        ? ball.isLegalDelivery
        : isLegalDelivery(ball.extraType);

    totalRuns += runsScored + extraRuns;
    extras += extraRuns;

    if (ball.isWicket) {
      totalWickets += 1;
    }
    if (legal) {
      legalBalls += 1;
    }
    if (runsScored === 4 && ball.extraType !== 'bye' && ball.extraType !== 'leg_bye') {
      fours += 1;
    }
    if (runsScored === 6 && ball.extraType !== 'bye' && ball.extraType !== 'leg_bye') {
      sixes += 1;
    }
  }

  return {
    totalRuns,
    totalWickets,
    legalBalls,
    extras,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(totalRuns, legalBalls),
    fours,
    sixes,
  };
}

/**
 * Checks whether an innings has reached completion.
 */
export function isInningsComplete({
  totalWickets,
  legalBalls,
  totalRuns,
  oversLimit = 20,
  targetRuns = null,
}) {
  if (totalWickets >= 10) return true;
  if (legalBalls >= oversLimit * 6) return true;
  if (targetRuns !== null && targetRuns !== undefined && totalRuns >= targetRuns) return true;
  return false;
}

const OUTCOME_WEIGHTS = [
  { weight: 30, runsScored: 0, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'Dot ball! Tight line and length.' },
  { weight: 28, runsScored: 1, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'Pushed into the gap for a quick single.' },
  { weight: 12, runsScored: 2, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'Good running between the wickets, two runs.' },
  { weight: 2, runsScored: 3, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'Timed well into the deep, three runs taken.' },
  { weight: 11, runsScored: 4, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'FOUR! Cracked through the covers to the boundary.' },
  { weight: 6, runsScored: 6, extraRuns: 0, extraType: null, isWicket: false, wicketType: null, commentary: 'SIX! Launched cleanly over long-on!' },
  { weight: 4, runsScored: 0, extraRuns: 1, extraType: 'wide', isWicket: false, wicketType: null, commentary: 'Wide ball signaled by the umpire.' },
  { weight: 2, runsScored: 1, extraRuns: 1, extraType: 'no_ball', isWicket: false, wicketType: null, commentary: 'No-ball! Overstepped by the bowler.' },
  { weight: 1, runsScored: 0, extraRuns: 1, extraType: 'bye', isWicket: false, wicketType: null, commentary: 'Beat the batter and keeper, one bye.' },
  { weight: 1, runsScored: 0, extraRuns: 1, extraType: 'leg_bye', isWicket: false, wicketType: null, commentary: 'Off the pads for a leg-bye.' },
  { weight: 3, runsScored: 0, extraRuns: 0, extraType: null, isWicket: true, wicketType: 'caught', commentary: 'OUT! Edged and taken cleanly!' },
];

const TOTAL_WEIGHT = OUTCOME_WEIGHTS.reduce((sum, item) => sum + item.weight, 0);

/**
 * Generates a weighted realistic cricket delivery outcome.
 */
export function generateRealisticOutcome() {
  let roll = Math.random() * TOTAL_WEIGHT;
  for (const outcome of OUTCOME_WEIGHTS) {
    roll -= outcome.weight;
    if (roll <= 0) {
      return {
        runsScored: outcome.runsScored,
        extraRuns: outcome.extraRuns,
        extraType: outcome.extraType,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        commentary: outcome.commentary,
      };
    }
  }
  return OUTCOME_WEIGHTS[0];
}
