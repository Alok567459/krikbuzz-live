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
        <div className="flex items-center justify-between border-b border-sand pb-3">
          <h3 className="font-display text-lg font-semibold text-charcoal">Innings Summary</h3>
          <Badge variant="neutral">{match?.format ?? 'T20'}</Badge>
        </div>

        {inningsList.length === 0 ? (
          <p className="text-sm text-charcoal-muted">No innings data recorded yet.</p>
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
                  className={`space-y-3 rounded-2xl border p-4 ${
                    isCurrent
                      ? 'border-sage-soft bg-forest-soft/50'
                      : 'border-sand bg-beige/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-charcoal">
                      Innings {inn.inningsNumber}: {display.battingTeam}
                    </span>
                    <Badge variant={isCurrent ? 'success' : 'neutral'}>
                      {isCurrent ? 'Active' : inn.isCompleted ? 'Completed' : 'Waiting'}
                    </Badge>
                  </div>
                  <p className="tabular-nums font-display text-3xl font-bold text-charcoal">
                    {display.totalRuns} / {display.totalWickets}
                  </p>
                  <p className="tabular-nums text-xs text-charcoal-muted">
                    Overs: <strong className="text-charcoal">{display.overs}</strong> • Run Rate:{' '}
                    <strong className="text-charcoal">
                      {Number(display.runRate ?? 0).toFixed(2)}
                    </strong>{' '}
                    • Extras: <strong className="text-charcoal">{display.extras}</strong>
                  </p>

                  {aiSummary ? (
                    <div className="rounded-xl border border-sage-soft bg-cream p-3.5 text-xs">
                      <p className="font-bold text-forest">AI Innings Summary</p>
                      <p className="mt-1 font-medium text-charcoal">{aiSummary.headline}</p>
                      {Array.isArray(aiSummary.highlights) ? (
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-charcoal-muted">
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
        <h3 className="font-display text-lg font-semibold text-charcoal">
          Over-by-Over Breakdown
        </h3>
        {overSummaries.length === 0 ? (
          <p className="text-sm text-charcoal-muted">
            Waiting for deliveries in the current session to populate over summaries.
          </p>
        ) : (
          <div className="space-y-2">
            {overSummaries.slice(0, 12).map((ov) => (
              <div
                key={ov.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-xs"
              >
                <span className="font-semibold text-forest">
                  Innings {ov.inningsNumber} • Over {ov.overNumber}
                </span>
                <span className="tabular-nums text-charcoal-muted">
                  <strong className="text-charcoal">{ov.runs}</strong> runs •{' '}
                  <strong className="text-charcoal">{ov.wickets}</strong> wicket(s) (
                  {ov.deliveries.length} deliveries)
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
