import { useEffect, useMemo, useState } from 'react';
import { fetchMyPredictions, submitPrediction } from '../../services/api.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

const BUCKETS = [
  { value: '0-5', label: '0–5 Runs', hint: 'Quiet over' },
  { value: '6-10', label: '6–10 Runs', hint: 'Steady pace' },
  { value: '11+', label: '11+ Runs', hint: 'Big over' },
];

export function PredictionsPanel({ match, scoreboard, token, lastSeq }) {
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [predictions, setPredictions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const inningsNumber = scoreboard?.inningsNumber ?? match?.currentInnings ?? 1;
  const legalBalls = scoreboard?.legalBalls ?? 0;
  const currentOver = Math.floor(legalBalls / 6);
  const ballsIntoOver = legalBalls % 6;
  const ballsUntilLock = 6 - ballsIntoOver;
  const targetOver = legalBalls === 0 ? 0 : currentOver + 1;
  const oversLimit = match?.oversLimit ?? 20;
  const isOverOutOfBounds = targetOver >= oversLimit;

  const existingForTarget = useMemo(
    () => predictions.find((p) => p.innings === inningsNumber && p.over === targetOver),
    [predictions, inningsNumber, targetOver]
  );

  useEffect(() => {
    if (!match?.id || !token) {
      setPredictions([]);
      return;
    }

    let cancelled = false;
    fetchMyPredictions(match.id, token)
      .then((data) => {
        if (!cancelled) {
          setPredictions(data.predictions ?? []);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [match?.id, token, lastSeq]);

  async function handleSubmit() {
    if (!token || !match?.id || isOverOutOfBounds) return;
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const data = await submitPrediction(
        match.id,
        { innings: inningsNumber, over: targetOver, bucket: selectedBucket },
        token
      );
      setPredictions((prev) => [data.prediction, ...prev]);
      setFeedback({
        type: 'success',
        message: `Prediction "${selectedBucket}" locked in for Innings ${inningsNumber}, Over ${targetOver}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not submit prediction',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const totalPoints = predictions.reduce((sum, p) => sum + (p.pointsAwarded ?? 0), 0);

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand pb-3">
        <div>
          <h3 className="font-display text-lg font-semibold text-charcoal">
            Next-Over Run Prediction
          </h3>
          <p className="text-xs text-charcoal-muted">
            Exact match: 10 pts • Adjacent bucket: 3 pts • Non-adjacent: 0 pts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">My Points: {totalPoints}</Badge>
          {isOverOutOfBounds ? (
            <Badge variant="danger">Innings Ending</Badge>
          ) : (
            <Badge variant="warning">
              {legalBalls === 0
                ? 'Open for Over 0'
                : `Over ${targetOver} locks in ${ballsUntilLock} ball${ballsUntilLock === 1 ? '' : 's'}`}
            </Badge>
          )}
        </div>
      </div>

      {!token ? (
        <p className="rounded-xl border border-sand bg-ivory p-4 text-sm text-charcoal-muted">
          Sign in to place over-by-over predictions and earn leaderboard points.
        </p>
      ) : (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-charcoal-muted">
              Target:{' '}
              <strong className="text-charcoal">
                Innings {inningsNumber}, Over {targetOver}
              </strong>
            </span>
            {existingForTarget ? (
              <Badge variant="neutral">
                Submitted: {existingForTarget.bucket}{' '}
                {existingForTarget.isLocked ? '(Locked)' : '(Open)'}
              </Badge>
            ) : null}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {BUCKETS.map((b) => {
              const isSelected = selectedBucket === b.value;
              return (
                <button
                  key={b.value}
                  type="button"
                  disabled={Boolean(existingForTarget) || isOverOutOfBounds}
                  onClick={() => setSelectedBucket(b.value)}
                  className={`rounded-xl border px-3 py-3 text-center transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-forest/30 disabled:cursor-not-allowed disabled:opacity-55 ${
                    isSelected
                      ? 'border-forest bg-forest-soft text-forest shadow-sm'
                      : 'border-sand bg-ivory text-charcoal hover:border-sage hover:bg-beige/70'
                  }`}
                >
                  <span className="block text-sm font-bold">{b.label}</span>
                  <span className="mt-0.5 block text-[11px] text-charcoal-subtle">{b.hint}</span>
                </button>
              );
            })}
          </div>

          <Button
            onClick={handleSubmit}
            disabled={submitting || Boolean(existingForTarget) || isOverOutOfBounds}
            className="w-full sm:w-auto"
          >
            {submitting
              ? 'Submitting...'
              : existingForTarget
                ? 'Prediction Submitted'
                : `Submit Prediction (${selectedBucket})`}
          </Button>

          {feedback.message ? (
            <p
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-sage-soft bg-forest-soft text-forest'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.message}
            </p>
          ) : null}
        </div>
      )}

      <div className="border-t border-sand pt-3.5">
        <h4 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-charcoal-subtle">
          Prediction History
        </h4>
        {predictions.length === 0 ? (
          <p className="text-xs text-charcoal-subtle">No predictions placed for this match yet.</p>
        ) : (
          <ul className="space-y-2">
            {predictions.slice(0, 8).map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-xs"
              >
                <span className="text-charcoal">
                  Innings {p.innings}, Over {p.over} —{' '}
                  <strong className="text-forest">{p.bucket}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      p.status === 'won'
                        ? 'success'
                        : p.status === 'lost'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {p.status}
                  </Badge>
                  <span className="tabular-nums font-bold text-charcoal">
                    +{p.pointsAwarded} pts
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
