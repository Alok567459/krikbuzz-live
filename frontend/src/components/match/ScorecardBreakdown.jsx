import { Badge } from '../ui/Badge.jsx';
import { Card } from '../ui/Card.jsx';

/**
 * Displays real innings totals, AI innings summaries (3 highlights), and over-by-over summary.
 */
export function ScorecardBreakdown({ match, scoreboard, balls, inningsSummaries = {} }) {
  const inningsList = match?.innings ?? [];

  const overSummaries = [];
  const overMap = new Map();
  for (const ball of balls) {
    const key = `${ball.inningsNumber}-${ball.overNumber}`;
    const entry = overMap.get(key) ?? {
      key,
      inningsNumber: ball.inningsNumber,
      overNumber: ball.overNumber,
      runs: 0,
      wickets: 0,
      deliveries: [],
    };
    entry.runs += (ball.runsScored ?? 0) + (ball.extraRuns ?? 0);
    if (ball.isWicket) entry.wickets += 1;
    entry.deliveries.push(ball);
    overMap.set(key, entry);
  }
  for (const entry of overMap.values()) {
    overSummaries.push(entry);
  }
  overSummaries.sort((a, b) => {
    if (b.inningsNumber !== a.inningsNumber) return b.inningsNumber - a.inningsNumber;
    return b.overNumber - a.overNumber;
  });

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-semibold text-white">Innings Summary</h3>
          <Badge variant="neutral">{match?.format ?? 'T20'}</Badge>
        </div>

        {inningsList.length === 0 ? (
          <p className="text-sm text-slate-400">No innings data recorded yet.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {inningsList.map((inn) => {
              const isCurrent =
                inn.inningsNumber === (scoreboard?.inningsNumber ?? match?.currentInnings);
              const display = isCurrent && scoreboard ? scoreboard : inn;
              const aiSummary = inningsSummaries[inn.inningsNumber] ?? inn.summary ?? null;

              return (
                <div
                  key={inn.inningsNumber}
                  className={`space-y-3 rounded-lg border p-4 ${
                    isCurrent
                      ? 'border-emerald-500/40 bg-slate-950/80'
                      : 'border-slate-800 bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">
                      Innings {inn.inningsNumber}: {display.battingTeam}
                    </span>
                    <Badge variant={isCurrent ? 'success' : 'neutral'}>
                      {isCurrent ? 'Active' : inn.isCompleted ? 'Completed' : 'Waiting'}
                    </Badge>
                  </div>
                  <p className="text-2xl font-bold text-white">
                    {display.totalRuns} / {display.totalWickets}
                  </p>
                  <p className="text-xs text-slate-300">
                    Overs: {display.overs} • Run Rate: {Number(display.runRate ?? 0).toFixed(2)} •
                    Extras: {display.extras}
                  </p>

                  {aiSummary ? (
                    <div className="rounded-lg border border-emerald-500/25 bg-slate-900/70 p-3 text-xs">
                      <p className="font-semibold text-emerald-300">AI Innings Summary</p>
                      <p className="mt-1 text-slate-200">{aiSummary.headline}</p>
                      {Array.isArray(aiSummary.highlights) ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-300">
                          {aiSummary.highlights.slice(0, 3).map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h3 className="text-base font-semibold text-white">Over-by-Over Breakdown</h3>
        {overSummaries.length === 0 ? (
          <p className="text-sm text-slate-400">
            Waiting for deliveries in the current session to populate over summaries.
          </p>
        ) : (
          <div className="space-y-2">
            {overSummaries.slice(0, 12).map((ov) => (
              <div
                key={ov.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-emerald-400">
                  Innings {ov.inningsNumber} • Over {ov.overNumber}
                </span>
                <span className="text-slate-300">
                  {ov.runs} runs • {ov.wickets} wicket(s) ({ov.deliveries.length} deliveries)
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
