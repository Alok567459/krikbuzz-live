import { useEffect, useState } from 'react';
import { fetchLeaderboard } from '../../services/api.js';
import { Card } from '../ui/Card.jsx';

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
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="text-base font-semibold text-white">Live Match Leaderboard</h3>
        <span className="text-xs text-slate-400">Auto-updates on over completion</span>
      </div>

      {error ? <p className="text-xs text-rose-400">{error}</p> : null}

      {leaderboard.length === 0 ? (
        <p className="text-sm text-slate-400">No predictions scored or submitted yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3">Fan</th>
                <th className="py-2 pr-3">Predictions</th>
                <th className="py-2 pr-3">Exact Hits</th>
                <th className="py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {leaderboard.map((row) => (
                <tr key={row.userId} className="text-slate-200">
                  <td className="py-2 pr-3 font-semibold text-emerald-400">#{row.rank}</td>
                  <td className="py-2 pr-3 font-medium text-white">{row.name}</td>
                  <td className="py-2 pr-3">{row.predictionsCount}</td>
                  <td className="py-2 pr-3">{row.exactHits}</td>
                  <td className="py-2 text-right font-bold text-white">{row.totalPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
