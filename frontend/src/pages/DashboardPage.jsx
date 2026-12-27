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
      <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-sand bg-beige/70 p-6 shadow-cozy sm:p-7">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">LIVE MATCH CENTRE</Badge>
            <span className="text-xs font-medium text-charcoal-subtle">
              {matches.length} active match(es)
            </span>
          </div>
          <h1 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
            Every ball, every over — warm, calm, and real-time.
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-charcoal-muted">
            {isAuthenticated
              ? `Welcome back, ${user.name}. Predict over runs, join fan chat, or ask our grounded AI about the match.`
              : 'Follow live ball-by-ball updates, or sign in to play over predictions and join the fan lounge.'}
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

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-charcoal">
              Latest Delivery &amp; Commentary
            </h2>
            <Badge variant={latestBall?.isAiCommentary ? 'success' : 'neutral'}>
              {latestBall?.isAiCommentary ? 'AI Commentary' : 'Live Ball'}
            </Badge>
          </div>
          {latestBall ? (
            <div className="rounded-xl border border-sand bg-ivory p-4 text-sm">
              <p className="tabular-nums text-xs font-bold text-forest">
                Over {latestBall.overNumber}.{latestBall.ballNumber} • Ball #
                {latestBall.seq ?? latestBall.sequenceNumber}
              </p>
              <p className="mt-1.5 leading-relaxed text-charcoal">
                {latestBall.commentary || `${latestBall.runsScored} run(s)`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-charcoal-muted">Waiting for the next live delivery...</p>
          )}
        </Card>

        <Card className="flex flex-col justify-between space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-charcoal">
              Explore Match Rooms
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">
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
