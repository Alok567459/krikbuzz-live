import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AskMatchPanel } from '../components/ai/AskMatchPanel.jsx';
import { ChatPanel } from '../components/chat/ChatPanel.jsx';
import { LiveScoreboard } from '../components/match/LiveScoreboard.jsx';
import { ScorecardBreakdown } from '../components/match/ScorecardBreakdown.jsx';
import { LeaderboardPanel } from '../components/predictions/LeaderboardPanel.jsx';
import { PredictionsPanel } from '../components/predictions/PredictionsPanel.jsx';
import { Card } from '../components/ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateDisplay.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const SUB_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'predictions', label: 'Predictions & Leaderboard' },
  { id: 'chat', label: 'Fan Chat' },
  { id: 'ai', label: 'Ask the Match (AI)' },
];

function getBallHighlightClass(ball) {
  if (ball.isWicket) return 'border-rose-200 bg-rose-50/70';
  if (ball.runsScored === 6) return 'border-sage-soft bg-forest-soft/60';
  if (ball.runsScored === 4) return 'border-sage-soft bg-beige/60';
  return 'border-sand bg-ivory';
}

export function MatchCentrePage({
  loading,
  error,
  onRetry,
  matches,
  scoreboard,
  balls,
  chatEvents = [],
  inningsSummaries = {},
  wsStatus,
  wsError,
  lastSeq,
  isStale = false,
  lastSyncedAt = null,
}) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, token } = useAuth();

  const activeTab = searchParams.get('tab') || 'overview';
  const match = matches.find((m) => m.id === id) || matches[0] || null;

  if (loading) {
    return <LoadingState message="Connecting to Krikbuzz Live backend..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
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
      {!isAuthenticated ? (
        <Card className="flex flex-wrap items-center justify-between gap-3 bg-beige/70 py-3.5">
          <p className="text-xs font-medium text-charcoal-muted">
            Sign in to submit over predictions and join the live fan chat.
          </p>
          <div className="flex gap-2">
            <Link
              to="/login"
              className="rounded-xl bg-forest px-3.5 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-forest-hover"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="rounded-xl border border-sand bg-cream px-3.5 py-1.5 text-xs font-semibold text-charcoal transition-colors hover:bg-beige"
            >
              Sign Up
            </Link>
          </div>
        </Card>
      ) : null}

      {wsError ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          {wsError} — automatic reconnection active (last seq: {lastSeq})
        </div>
      ) : null}

      <LiveScoreboard
        match={match}
        scoreboard={scoreboard}
        recentBalls={balls}
        wsStatus={wsStatus}
        lastSeq={lastSeq}
        isStale={isStale}
        lastSyncedAt={lastSyncedAt}
      />

      <div
        role="tablist"
        aria-label="Match Centre Sections"
        className="flex flex-wrap gap-2 rounded-2xl border border-sand bg-beige/50 p-2"
      >
        {SUB_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSearchParams(tab.id === 'overview' ? {} : { tab: tab.id })}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-forest/30 ${
                isSelected
                  ? 'bg-forest text-cream shadow-sm'
                  : 'text-charcoal-muted hover:bg-cream hover:text-charcoal'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'scorecard' ? (
        <ScorecardBreakdown
          match={match}
          scoreboard={scoreboard}
          balls={balls}
          inningsSummaries={inningsSummaries}
        />
      ) : activeTab === 'predictions' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <PredictionsPanel
            match={match}
            scoreboard={scoreboard}
            token={token}
            lastSeq={lastSeq}
          />
          <LeaderboardPanel matchId={match.id} lastSeq={lastSeq} />
        </div>
      ) : activeTab === 'chat' ? (
        <ChatPanel
          matchId={match.id}
          token={token}
          wsStatus={wsStatus}
          liveChatEvents={chatEvents}
        />
      ) : activeTab === 'ai' ? (
        <AskMatchPanel matchId={match.id} />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <div className="flex items-center justify-between border-b border-sand pb-3">
                <h3 className="font-display text-base font-semibold text-charcoal">
                  Ball-by-Ball Commentary
                </h3>
                <span className="text-xs text-charcoal-subtle">Latest 15</span>
              </div>
              {latestBalls.length === 0 ? (
                <p className="mt-4 text-sm text-charcoal-muted">
                  Waiting for live ball-by-ball commentary...
                </p>
              ) : (
                <ul className="mt-3 max-h-80 space-y-2.5 overflow-y-auto pr-1" aria-live="polite">
                  {latestBalls.map((ball) => (
                    <li
                      key={ball.seq ?? ball.sequenceNumber}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${getBallHighlightClass(
                        ball
                      )}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-nums font-bold text-forest">
                          {ball.overNumber}.{ball.ballNumber}{' '}
                          <span className="font-normal text-charcoal-subtle">
                            (#{ball.seq ?? ball.sequenceNumber})
                          </span>
                        </span>
                        {ball.isAiCommentary ? (
                          <span className="rounded-full bg-forest-soft px-2 py-0.5 text-[10px] font-semibold text-forest">
                            AI
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 leading-relaxed text-charcoal">
                        {ball.commentary || `${ball.runsScored} run(s)`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <ChatPanel
              matchId={match.id}
              token={token}
              wsStatus={wsStatus}
              liveChatEvents={chatEvents}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <PredictionsPanel
              match={match}
              scoreboard={scoreboard}
              token={token}
              lastSeq={lastSeq}
            />
            <div className="space-y-6">
              <LeaderboardPanel matchId={match.id} lastSeq={lastSeq} />
              <AskMatchPanel matchId={match.id} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
