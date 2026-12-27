import { Link } from 'react-router-dom';
import { LiveScoreboard } from '../components/match/LiveScoreboard.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateDisplay.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function DashboardPage({
  loading,
  error,
  onRetry,
  matches,
  activeMatch,
  scoreboard,
  balls,
  wsStatus,
  lastSeq,
  isStale = false,
  lastSyncedAt = null,
}) {
  const { isAuthenticated, user } = useAuth();

  if (loading) {
    return <LoadingState message="Loading Krikbuzz Live Match Centre..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!activeMatch) {
    return (
      <EmptyState
        title="No live matches available"
        description="Start the backend server to initialize the live demo match."
        actionLabel="Refresh"
        onAction={onRetry}
      />
    );
  }

  const latestBall = balls.at(-1) ?? null;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/20 bg-gradient-to-r from-slate-900 to-slate-900/60 p-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="success">LIVE MATCH CENTRE</Badge>
            <span className="text-xs text-slate-400">{matches.length} active match(es)</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
            Krikbuzz Live — Real-Time Cricket &amp; AI
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            {isAuthenticated
              ? `Welcome back, ${user.name}! Predict over runs, chat live, or ask AI about the match.`
              : 'Watch live ball-by-ball updates, or sign in to play over predictions and join fan chat.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to={`/matches/${activeMatch.id}`}>
            <Button>Open Match Centre</Button>
          </Link>
          {!isAuthenticated ? (
            <Link to="/signup">
              <Button variant="secondary">Create Fan Account</Button>
            </Link>
          ) : null}
        </div>
      </section>

      <LiveScoreboard
        match={activeMatch}
        scoreboard={scoreboard}
        recentBalls={balls}
        wsStatus={wsStatus}
        lastSeq={lastSeq}
        isStale={isStale}
        lastSyncedAt={lastSyncedAt}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Latest Delivery &amp; AI Commentary</h2>
            <Badge variant={latestBall?.isAiCommentary ? 'success' : 'neutral'}>
              {latestBall?.isAiCommentary ? 'AI Commentary' : 'Live Ball'}
            </Badge>
          </div>
          {latestBall ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-sm">
              <p className="text-xs font-semibold text-emerald-400">
                Over {latestBall.overNumber}.{latestBall.ballNumber} • Seq #
                {latestBall.seq ?? latestBall.sequenceNumber}
              </p>
              <p className="mt-1 text-slate-200">
                {latestBall.commentary || `${latestBall.runsScored} run(s)`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-400">Waiting for the next live delivery...</p>
          )}
        </Card>

        <Card className="flex flex-col justify-between space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Interactive Features</h2>
            <p className="mt-1 text-xs text-slate-400">
              Jump directly into over-by-over predictions, moderated fan chat, or grounded AI Q&amp;A.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/matches/${activeMatch.id}?tab=predictions`}>
              <Button variant="secondary">Predictions &amp; Leaderboard</Button>
            </Link>
            <Link to={`/matches/${activeMatch.id}?tab=chat`}>
              <Button variant="secondary">Fan Chat</Button>
            </Link>
            <Link to={`/matches/${activeMatch.id}?tab=ai`}>
              <Button variant="secondary">Ask the Match (AI)</Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
