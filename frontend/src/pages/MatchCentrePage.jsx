import { LiveScoreboard } from '../components/match/LiveScoreboard.jsx';
import { Card } from '../components/ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateDisplay.jsx';

export function MatchCentrePage({
  activeTab,
  loading,
  error,
  onRetry,
  match,
  scoreboard,
  balls,
  wsStatus,
  wsError,
  lastSeq,
}) {
  if (loading) {
    return <LoadingState message="Connecting to Krikbuzz Live backend..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (activeTab === 'scorecard') {
    return (
      <EmptyState
        title="Detailed Scorecard Coming Soon"
        description="Full batting, bowling, and fall-of-wickets tables will be populated in an upcoming phase."
      />
    );
  }

  if (activeTab === 'predictions') {
    return (
      <EmptyState
        title="Fan Predictions Coming Soon"
        description="Over-by-over and match predictions will be unlocked in the Predictions & Chat phase."
      />
    );
  }

  if (activeTab === 'ai-insights') {
    return (
      <EmptyState
        title="AI Match Insights Coming Soon"
        description="Grounded Gemini commentary and match Q&A will be enabled in the AI integration phase."
      />
    );
  }

  if (!match) {
    return (
      <EmptyState
        title="No live matches found"
        description="Start the backend simulator to initialize the live demo match."
        actionLabel="Refresh"
        onAction={onRetry}
      />
    );
  }

  const latestBalls = [...balls].reverse().slice(0, 15);

  return (
    <div className="space-y-6">
      {wsError ? (
        <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2 text-xs text-amber-200">
          {wsError} — automatic reconnection active (last seq: {lastSeq})
        </div>
      ) : null}

      <LiveScoreboard
        match={match}
        scoreboard={scoreboard}
        recentBalls={balls}
        wsStatus={wsStatus}
        lastSeq={lastSeq}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold text-white">Live Commentary Feed</h3>
          {latestBalls.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">
              Waiting for live ball-by-ball commentary...
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {latestBalls.map((ball) => (
                <li
                  key={ball.seq ?? ball.sequenceNumber}
                  className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-emerald-400">
                    {ball.overNumber}.{ball.ballNumber}
                  </span>{' '}
                  <span className="text-slate-500">(Seq #{ball.seq ?? ball.sequenceNumber})</span>{' '}
                  <span className="text-slate-200">
                    {ball.commentary || `${ball.runsScored} run(s)`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-white">Fan Chat &amp; Match Pulse</h3>
          <p className="mt-2 text-sm text-slate-400">
            Interactive fan chat and live predictions will be enabled in the next phase.
          </p>
        </Card>
      </div>
    </div>
  );
}
