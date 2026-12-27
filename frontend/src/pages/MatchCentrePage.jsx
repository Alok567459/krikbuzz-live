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
        <Card className="flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="text-xs text-slate-300">
            Sign in to submit over predictions and join live fan chat.
          </p>
          <div className="flex gap-2">
            <Link
              to="/login"
              className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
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
          className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-4 py-2 text-xs text-amber-200"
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
        className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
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
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-400 ${
                isSelected
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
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
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <h3 className="text-sm font-semibold text-white">Live Commentary Feed</h3>
              {latestBalls.length === 0 ? (
                <p className="mt-2 text-sm text-slate-400">
                  Waiting for live ball-by-ball commentary...
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5" aria-live="polite">
                  {latestBalls.map((ball) => (
                    <li
                      key={ball.seq ?? ball.sequenceNumber}
                      className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-emerald-400">
                        {ball.overNumber}.{ball.ballNumber}
                      </span>{' '}
                      <span className="text-slate-500">
                        (Seq #{ball.seq ?? ball.sequenceNumber})
                      </span>{' '}
                      {ball.isAiCommentary ? (
                        <span className="mr-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          AI
                        </span>
                      ) : null}
                      <span className="text-slate-200">
                        {ball.commentary || `${ball.runsScored} run(s)`}
                      </span>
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
