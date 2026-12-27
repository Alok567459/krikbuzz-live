import { useEffect, useState } from 'react';
import { fetchLeaderboard } from '../../services/api.js';
import { Card } from '../ui/Card.jsx';

function getRankBadgeClass(rank) {
  if (rank === 1) return 'bg-amber-100 text-amber-900 border-amber-300';
  if (rank === 2) return 'bg-beige text-charcoal border-sand';
  if (rank === 3) return 'bg-forest-soft text-forest border-sage-soft';
  return 'bg-ivory text-charcoal-subtle border-sand';
}

export function LeaderboardPanel({ matchId, lastSeq }) {
  const [leaderboard, setLeaderboard] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!matchId) return;
    let cancelled = false;

    fetchLeaderboard(matchId)
      .then((data) => {
        if (!cancelled) {
          setLeaderboard(data.leaderboard ?? []);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load leaderboard');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, lastSeq]);

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand pb-3">
        <h3 className="font-display text-lg font-semibold text-charcoal">
          Live Match Leaderboard
        </h3>
        <span className="text-xs text-charcoal-subtle">Updates on over completion</span>
      </div>

      {error ? (
        <p role="alert" className="text-xs text-rose-700">
          {error}
        </p>
      ) : null}

      {leaderboard.length === 0 ? (
        <p className="py-4 text-sm text-charcoal-muted">No predictions scored or submitted yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sand text-charcoal-subtle">
                <th className="py-2.5 pr-3 font-semibold">Rank</th>
                <th className="py-2.5 pr-3 font-semibold">Fan</th>
                <th className="py-2.5 pr-3 font-semibold">Predictions</th>
                <th className="py-2.5 pr-3 font-semibold">Exact Hits</th>
                <th className="py-2.5 text-right font-semibold">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/70">
              {leaderboard.map((row) => (
                <tr key={row.userId} className="transition-colors hover:bg-ivory">
                  <td className="py-2.5 pr-3">
                    <span
                      className={`tabular-nums inline-flex h-6 min-w-[2rem] items-center justify-center rounded-full border px-2 text-[11px] font-bold ${getRankBadgeClass(
                        row.rank
                      )}`}
                    >
                      #{row.rank}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-charcoal">{row.name}</td>
                  <td className="tabular-nums py-2.5 pr-3 text-charcoal-muted">
                    {row.predictionsCount}
                  </td>
                  <td className="tabular-nums py-2.5 pr-3 text-charcoal-muted">{row.exactHits}</td>
                  <td className="tabular-nums py-2.5 text-right text-sm font-bold text-forest">
                    {row.totalPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
