import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';

export function ScoreboardPlaceholder() {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Featured Match Placeholder
          </p>
          <h2 className="text-lg font-semibold text-white">IND vs AUS — Match Centre</h2>
        </div>
        <Badge variant="neutral">Awaiting Live Feed</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-slate-200">IND</span>
            <span className="text-2xl font-bold text-white">-- / --</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">Overs: --.- • Run Rate: -.--</p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-slate-200">AUS</span>
            <span className="text-2xl font-bold text-slate-400">Yet to bat</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">Overs: --.- • Target: --</p>
        </div>
      </div>

      <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/40 p-3 text-xs text-slate-400">
        Ball-by-ball commentary, live WebSocket updates, predictions, and AI insights will be
        enabled in upcoming phases.
      </div>
    </Card>
  );
}
