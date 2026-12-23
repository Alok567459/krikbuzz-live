import { useEffect, useState } from 'react';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { fetchAdminStatus, simulateMatchBall } from '../services/api.js';

export function AdminPage() {
  const { token } = useAuth();
  const [verified, setVerified] = useState('checking');
  const [runs, setRuns] = useState(4);
  const [extraType, setExtraType] = useState('');
  const [isWicket, setIsWicket] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    fetchAdminStatus(token)
      .then(() => setVerified('ok'))
      .catch(() => setVerified('denied'));
  }, [token]);

  async function handleSimulate(e) {
    e.preventDefault();
    setSubmitting(true);
    setResultMsg('');
    setError('');

    try {
      const payload = {
        runsScored: Number(runs),
        extraType: extraType || null,
        extraRuns: extraType ? 1 : 0,
        isWicket,
      };
      const res = await simulateMatchBall('demo', payload, token);
      setResultMsg(
        `Simulated Seq #${res.ball.sequenceNumber} (${res.innings.totalRuns}/${res.innings.totalWickets} in ${res.innings.overs} ov)`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h1 className="text-xl font-bold text-white">Admin Match Controls</h1>
            <p className="text-xs text-slate-400">
              Server-verified RBAC endpoint (`POST /api/matches/demo/simulate`)
            </p>
          </div>
          <Badge variant={verified === 'ok' ? 'success' : 'danger'}>
            {verified === 'ok' ? 'Admin Verified' : 'RBAC Checking'}
          </Badge>
        </div>

        <form onSubmit={handleSimulate} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sim-runs" className="mb-1 block text-xs text-slate-300">
                Runs Scored (0–6)
              </label>
              <input
                id="sim-runs"
                type="number"
                min={0}
                max={6}
                value={runs}
                onChange={(e) => setRuns(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="sim-extra" className="mb-1 block text-xs text-slate-300">
                Extra Type
              </label>
              <select
                id="sim-extra"
                value={extraType}
                onChange={(e) => setExtraType(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value="">None (Legal)</option>
                <option value="wide">Wide</option>
                <option value="no_ball">No Ball</option>
                <option value="bye">Bye</option>
                <option value="leg_bye">Leg Bye</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={isWicket}
              onChange={(e) => setIsWicket(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950"
            />
            Wicket delivery
          </label>

          <Button type="submit" disabled={submitting || verified !== 'ok'}>
            {submitting ? 'Simulating...' : 'Record Simulated Ball'}
          </Button>
        </form>

        {resultMsg ? (
          <p role="status" className="text-xs text-emerald-400">
            {resultMsg}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-xs text-rose-400">
            {error}
          </p>
        ) : null}
      </Card>
    </div>
  );
}
