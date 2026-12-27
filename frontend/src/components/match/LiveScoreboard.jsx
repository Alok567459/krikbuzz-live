import { useState } from 'react';
import {
  getNotificationPermission,
  isNotificationSupported,
  requestWicketNotificationPermission,
} from '../../utils/notifications.js';
import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';

function formatDeliveryPill(ball) {
  if (ball.isWicket) {
    return { text: 'W', cls: 'bg-rose-100 text-rose-800 border-rose-300' };
  }
  if (ball.extraType === 'wide') {
    return { text: 'Wd', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  if (ball.extraType === 'no_ball') {
    return { text: 'Nb', cls: 'bg-amber-100 text-amber-900 border-amber-300' };
  }
  if (ball.extraType === 'bye') {
    return { text: `${ball.extraRuns}B`, cls: 'bg-beige text-charcoal-muted border-sand' };
  }
  if (ball.extraType === 'leg_bye') {
    return { text: `${ball.extraRuns}LB`, cls: 'bg-beige text-charcoal-muted border-sand' };
  }
  if (ball.runsScored === 6) {
    return { text: '6', cls: 'bg-forest text-cream border-forest shadow-sm' };
  }
  if (ball.runsScored === 4) {
    return { text: '4', cls: 'bg-forest-soft text-forest border-sage-soft' };
  }
  if ((ball.runsScored ?? 0) === 0) {
    return { text: '•', cls: 'bg-ivory text-charcoal-subtle border-sand' };
  }
  return {
    text: String(ball.runsScored ?? 0),
    cls: 'bg-beige text-charcoal border-sand',
  };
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
    <Card className="space-y-5">
      {isStale ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          Offline mode — showing last synchronized scoreboard (stale data
          {lastSyncedAt ? `, synced at ${new Date(lastSyncedAt).toLocaleTimeString()}` : ''}).
          Will automatically resynchronize when connectivity returns.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sage">
            Innings {activeScore.inningsNumber} • {match?.format ?? 'T20'} • Ball #{lastSeq}
          </p>
          <h2 className="mt-0.5 font-display text-xl font-bold text-charcoal sm:text-2xl">
            {match?.title ?? `${activeScore.battingTeam} vs ${activeScore.bowlingTeam}`}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isNotificationSupported() ? (
            <button
              type="button"
              onClick={handleEnableAlerts}
              disabled={notifPermission === 'granted'}
              className="rounded-full border border-sand bg-beige px-3 py-1 text-xs font-semibold text-charcoal-muted transition-colors hover:border-sage hover:text-charcoal focus:outline-none focus:ring-2 focus:ring-forest/30 disabled:opacity-70"
            >
              {notifPermission === 'granted'
                ? 'Wicket Alerts On'
                : notifPermission === 'denied'
                  ? 'Alerts Blocked'
                  : 'Enable Wicket Alerts'}
            </button>
          ) : null}
          <Badge variant={statusBadge.variant}>
            <span
              className={`h-1.5 w-1.5 rounded-full bg-current ${
                !isStale && wsStatus === 'connected' ? 'live-dot' : ''
              }`}
              aria-hidden="true"
            />
            {statusBadge.text}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-sage-soft bg-forest-soft/60 p-5 transition-colors duration-200">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold uppercase tracking-wide text-forest">
              {activeScore.battingTeam} <span className="font-medium text-sage">• Batting</span>
            </span>
            <span className="tabular-nums font-display text-4xl font-bold tracking-tight text-charcoal">
              {activeScore.totalRuns}
              <span className="text-charcoal-subtle">/</span>
              {activeScore.totalWickets}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-charcoal-muted">
            <span>
              Overs:{' '}
              <strong className="tabular-nums font-semibold text-charcoal">
                {activeScore.overs}
              </strong>
            </span>
            <span>
              Run Rate:{' '}
              <strong className="tabular-nums font-semibold text-charcoal">
                {Number(activeScore.runRate ?? 0).toFixed(2)}
              </strong>
            </span>
            <span>
              Extras:{' '}
              <strong className="tabular-nums font-semibold text-charcoal">
                {activeScore.extras}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-sand bg-beige/70 p-5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm font-bold uppercase tracking-wide text-charcoal-muted">
              {activeScore.bowlingTeam} <span className="font-normal">• Bowling</span>
            </span>
            <span className="tabular-nums font-display text-xl font-semibold text-charcoal">
              {match?.targetRuns ? `Target ${match.targetRuns}` : '1st Innings'}
            </span>
          </div>
          <p className="mt-3 text-xs text-charcoal-muted">
            Match Status:{' '}
            <strong className="capitalize text-charcoal">{match?.status ?? 'live'}</strong>
          </p>
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-charcoal-subtle">
          Recent Deliveries
        </p>
        {recentBalls.length === 0 ? (
          <p className="text-xs text-charcoal-subtle">Waiting for deliveries...</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {recentBalls.slice(-12).map((ball) => {
              const pill = formatDeliveryPill(ball);
              return (
                <span
                  key={ball.seq ?? ball.sequenceNumber}
                  title={ball.commentary ?? ''}
                  className={`tabular-nums inline-flex h-8 min-w-[2.1rem] items-center justify-center rounded-full border px-2.5 text-xs font-bold transition-transform duration-150 hover:scale-105 ${pill.cls}`}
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
