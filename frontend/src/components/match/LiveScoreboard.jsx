import { useState } from 'react';
import {
  getNotificationPermission,
  isNotificationSupported,
  requestWicketNotificationPermission,
} from '../../utils/notifications.js';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';

function formatDeliveryPill(ball) {
  if (ball.isWicket) return { text: 'W', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
  if (ball.extraType === 'wide') return { text: 'Wd', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  if (ball.extraType === 'no_ball') return { text: 'Nb', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  if (ball.extraType === 'bye') return { text: `${ball.extraRuns}B`, cls: 'bg-slate-800 text-slate-300 border-slate-700' };
  if (ball.extraType === 'leg_bye') return { text: `${ball.extraRuns}LB`, cls: 'bg-slate-800 text-slate-300 border-slate-700' };
  if (ball.runsScored === 6) return { text: '6', cls: 'bg-emerald-500/25 text-emerald-300 border-emerald-500/50' };
  if (ball.runsScored === 4) return { text: '4', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
  return { text: String(ball.runsScored ?? 0), cls: 'bg-slate-800 text-slate-200 border-slate-700' };
}

export function LiveScoreboard({
  match,
  scoreboard,
  recentBalls,
  wsStatus,
  lastSeq,
  isStale = false,
  lastSyncedAt = null,
}) {
  const [notifPermission, setNotifPermission] = useState(getNotificationPermission);

  async function handleEnableAlerts() {
    const result = await requestWicketNotificationPermission();
    setNotifPermission(result);
  }

  const statusBadge = isStale
    ? { variant: 'warning', text: 'Offline (Stale)' }
    : wsStatus === 'connected'
      ? { variant: 'success', text: 'Live WS' }
      : wsStatus === 'reconnecting'
        ? { variant: 'warning', text: 'Reconnecting...' }
        : { variant: 'neutral', text: 'Connecting...' };

  const activeScore = scoreboard ?? {
    inningsNumber: match?.currentInnings ?? 1,
    battingTeam: match?.teamA ?? 'IND',
    bowlingTeam: match?.teamB ?? 'AUS',
    totalRuns: 0,
    totalWickets: 0,
    overs: '0.0',
    runRate: 0,
    extras: 0,
  };

  return (
    <Card className="space-y-4">
      {isStale ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-2 text-xs text-amber-200"
        >
          Offline mode — showing last synchronized scoreboard (stale data
          {lastSyncedAt ? `, synced at ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}).
          Will automatically resynchronize when connectivity returns.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
            Innings {activeScore.inningsNumber} • {match?.format ?? 'T20'} • Seq #{lastSeq}
          </p>
          <h2 className="text-lg font-semibold text-white">
            {match?.title ?? `${activeScore.battingTeam} vs ${activeScore.bowlingTeam}`}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isNotificationSupported() ? (
            <button
              type="button"
              onClick={handleEnableAlerts}
              disabled={notifPermission === 'granted'}
              className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-emerald-500/50 disabled:opacity-60"
            >
              {notifPermission === 'granted'
                ? 'Wicket Alerts On'
                : notifPermission === 'denied'
                  ? 'Alerts Blocked'
                  : 'Enable Wicket Alerts'}
            </button>
          ) : null}
          <Badge variant={statusBadge.variant}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {statusBadge.text}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-emerald-500/30 bg-slate-950/70 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-emerald-300">
              {activeScore.battingTeam} (Batting)
            </span>
            <span className="text-3xl font-bold text-white">
              {activeScore.totalRuns} / {activeScore.totalWickets}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-300">
            Overs: <span className="font-semibold text-white">{activeScore.overs}</span> • Run
            Rate:{' '}
            <span className="font-semibold text-white">
              {Number(activeScore.runRate ?? 0).toFixed(2)}
            </span>{' '}
            • Extras: <span className="font-semibold text-white">{activeScore.extras}</span>
          </p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-slate-200">
              {activeScore.bowlingTeam} (Bowling)
            </span>
            <span className="text-xl font-semibold text-slate-300">
              {match?.targetRuns ? `Target: ${match.targetRuns}` : '1st Innings'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            Status: <span className="capitalize text-slate-200">{match?.status ?? 'live'}</span>
          </p>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          Recent Deliveries
        </p>
        {recentBalls.length === 0 ? (
          <p className="text-xs text-slate-500">Waiting for deliveries...</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {recentBalls.slice(-12).map((ball) => {
              const pill = formatDeliveryPill(ball);
              return (
                <span
                  key={ball.seq ?? ball.sequenceNumber}
                  title={ball.commentary ?? ''}
                  className={`inline-flex h-8 min-w-[2rem] items-center justify-center rounded-full border px-2 text-xs font-semibold ${pill.cls}`}
                >
                  {pill.text}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
