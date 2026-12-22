import { describe, expect, it } from 'vitest';
import {
  calculateInningsScore,
  calculateRunRate,
  computeNextBallPosition,
  formatOvers,
  isInningsComplete,
  isLegalDelivery,
} from '../src/services/scoringEngine.js';

describe('Cricket Scoring Engine', () => {
  it('distinguishes legal and illegal deliveries accurately', () => {
    expect(isLegalDelivery(null)).toBe(true);
    expect(isLegalDelivery(undefined)).toBe(true);
    expect(isLegalDelivery('bye')).toBe(true);
    expect(isLegalDelivery('leg_bye')).toBe(true);
    expect(isLegalDelivery('wide')).toBe(false);
    expect(isLegalDelivery('no_ball')).toBe(false);
  });

  it('formats overs using legal balls only (e.g. 5 overs 3 balls -> "5.3")', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(3)).toBe('0.3');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(33)).toBe('5.3');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('calculates run rate correctly and handles zero legal balls', () => {
    expect(calculateRunRate(10, 0)).toBe(0);
    expect(calculateRunRate(33, 33)).toBe(6);
    expect(calculateRunRate(45, 24)).toBe(11.25);
  });

  it('computes next ball over and ball number', () => {
    expect(computeNextBallPosition(0)).toEqual({ overNumber: 0, ballNumber: 1 });
    expect(computeNextBallPosition(5)).toEqual({ overNumber: 0, ballNumber: 6 });
    expect(computeNextBallPosition(6)).toEqual({ overNumber: 1, ballNumber: 1 });
    expect(computeNextBallPosition(33)).toEqual({ overNumber: 5, ballNumber: 4 });
  });

  it('calculates full innings score including extras, boundaries, wickets, and run rate', () => {
    const balls = [
      { runsScored: 4, extraRuns: 0, extraType: null, isWicket: false, isLegalDelivery: true },
      { runsScored: 0, extraRuns: 1, extraType: 'wide', isWicket: false, isLegalDelivery: false },
      { runsScored: 6, extraRuns: 0, extraType: null, isWicket: false, isLegalDelivery: true },
      { runsScored: 1, extraRuns: 1, extraType: 'no_ball', isWicket: false, isLegalDelivery: false },
      { runsScored: 0, extraRuns: 2, extraType: 'bye', isWicket: false, isLegalDelivery: true },
      { runsScored: 0, extraRuns: 1, extraType: 'leg_bye', isWicket: false, isLegalDelivery: true },
      { runsScored: 0, extraRuns: 0, extraType: null, isWicket: true, isLegalDelivery: true },
      { runsScored: 1, extraRuns: 0, extraType: null, isWicket: false, isLegalDelivery: true },
    ];

    const score = calculateInningsScore(balls);
    // Runs: 4 + 1 + 6 + 2 + 2 + 1 + 0 + 1 = 17
    // Legal balls: 6 (wide and no_ball excluded) -> 1.0 overs
    // Extras: 1 (wide) + 1 (no_ball) + 2 (bye) + 1 (leg_bye) = 5
    expect(score).toEqual({
      totalRuns: 17,
      totalWickets: 1,
      legalBalls: 6,
      extras: 5,
      overs: '1.0',
      runRate: 17,
      fours: 1,
      sixes: 1,
    });
  });

  it('detects innings completion by wickets, overs, or target chased', () => {
    expect(isInningsComplete({ totalWickets: 10, legalBalls: 12, totalRuns: 80, oversLimit: 20 })).toBe(true);
    expect(isInningsComplete({ totalWickets: 3, legalBalls: 120, totalRuns: 150, oversLimit: 20 })).toBe(true);
    expect(isInningsComplete({ totalWickets: 2, legalBalls: 50, totalRuns: 140, oversLimit: 20, targetRuns: 140 })).toBe(true);
    expect(isInningsComplete({ totalWickets: 2, legalBalls: 50, totalRuns: 139, oversLimit: 20, targetRuns: 140 })).toBe(false);
  });
});
