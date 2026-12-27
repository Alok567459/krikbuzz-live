/**
 * Browser Notification helper for live wicket alerts (Bonus A).
 */

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestWicketNotificationPermission() {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function notifyWicket(ball, matchTitle = 'Krikbuzz Live') {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return null;
  }

  try {
    return new Notification(`WICKET! ${matchTitle}`, {
      body: `${ball.overNumber}.${ball.ballNumber} — ${ball.wicketType || 'Out'}! ${
        ball.scoreboard
          ? `Score: ${ball.scoreboard.totalRuns}/${ball.scoreboard.totalWickets} (${ball.scoreboard.overs} ov)`
          : ''
      }`.trim(),
      tag: `wicket-${ball.matchId}-${ball.seq ?? ball.sequenceNumber}`,
    });
  } catch {
    return null;
  }
}
