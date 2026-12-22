import { ScoreboardPlaceholder } from '../components/match/ScoreboardPlaceholder.jsx';
import { Card } from '../components/ui/Card.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateDisplay.jsx';

export function MatchCentrePage({ activeTab, loading, error, onRetry }) {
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
        description="Full batting, bowling, and fall-of-wickets tables will be populated once match models and scoring APIs are added."
      />
    );
  }

  if (activeTab === 'predictions') {
    return (
      <EmptyState
        title="Fan Predictions Coming Soon"
        description="Over-by-over and match predictions will be unlocked after authentication and database schemas are implemented."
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

  return (
    <div className="space-y-6">
      <ScoreboardPlaceholder />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-sm font-semibold text-white">Live Commentary Feed</h3>
          <p className="mt-2 text-sm text-slate-400">
            No deliveries recorded yet. Real-time ball events will stream here via WebSockets.
          </p>
        </Card>

        <Card>
          <h3 className="text-sm font-semibold text-white">Fan Chat &amp; Match Pulse</h3>
          <p className="mt-2 text-sm text-slate-400">
            Interactive fan chat and live win-probability pulse will appear here in later phases.
          </p>
        </Card>
      </div>
    </div>
  );
}
