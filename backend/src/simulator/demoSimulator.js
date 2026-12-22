import { DEMO_MATCH_ID, ensureDemoMatch, recordNextBall } from '../services/match.service.js';

let intervalId = null;
let isTickRunning = false;

/**
 * Starts the singleton demo match ball simulator.
 * Ensures only one simulator instance runs per backend process.
 */
export async function startDemoSimulator({
  intervalMs = 3000,
  onBall = recordNextBall,
  ensureMatch = ensureDemoMatch,
} = {}) {
  if (intervalId !== null) {
    return { started: false, alreadyRunning: true };
  }

  await ensureMatch();

  intervalId = setInterval(async () => {
    if (isTickRunning) return;
    isTickRunning = true;
    try {
      await onBall(DEMO_MATCH_ID);
    } catch (err) {
      console.error('[DemoSimulator] Failed to record ball:', err?.message || err);
    } finally {
      isTickRunning = false;
    }
  }, intervalMs);

  return { started: true, alreadyRunning: false, intervalMs };
}

/**
 * Stops the demo simulator cleanly on server shutdown.
 */
export function stopDemoSimulator() {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
  isTickRunning = false;
}

/**
 * Returns whether the singleton demo simulator is currently active.
 */
export function isDemoSimulatorRunning() {
  return intervalId !== null;
}
