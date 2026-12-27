import { useCallback, useEffect, useRef, useState } from 'react';
import { notifyWicket } from '../utils/notifications.js';

const WS_BASE_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:4000';
const MAX_RECONNECT_DELAY_MS = 10000;

/**
 * Formats legal ball count into standard cricket overs notation (e.g., 33 -> "5.3").
 */
function formatOvers(legalBalls) {
  const safe = Math.max(0, Math.floor(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

/**
 * Applies a single ball event incrementally to the current innings scoreboard
 * when a replayed historical ball does not include a precomputed scoreboard snapshot.
 */
function applyBallToScoreboard(prev, ball) {
  if (ball.scoreboard) {
    return ball.scoreboard;
  }

  const isSameInnings = prev && prev.inningsNumber === ball.inningsNumber;
  const base = isSameInnings
    ? prev
    : {
        inningsNumber: ball.inningsNumber,
        battingTeam: prev?.battingTeam ?? 'BAT',
        bowlingTeam: prev?.bowlingTeam ?? 'BOWL',
        totalRuns: 0,
        totalWickets: 0,
        legalBalls: 0,
        extras: 0,
        overs: '0.0',
        runRate: 0,
      };

  const totalRuns = base.totalRuns + (ball.runsScored ?? 0) + (ball.extraRuns ?? 0);
  const totalWickets = base.totalWickets + (ball.isWicket ? 1 : 0);
  const legalBalls = base.legalBalls + (ball.isLegalDelivery ? 1 : 0);
  const extras = base.extras + (ball.extraRuns ?? 0);
  const overs = formatOvers(legalBalls);
  const runRate = legalBalls > 0 ? Number(((totalRuns * 6) / legalBalls).toFixed(2)) : 0;

  return {
    ...base,
    totalRuns,
    totalWickets,
    legalBalls,
    extras,
    overs,
    runRate,
  };
}

/**
 * Reusable React hook for connecting to `/ws?matchId=<id>&since=<seq>`.
 * Handles sequence tracking, deduplication, ordered processing, automatic
 * reconnection with missed-event replay, and clean unmount teardown.
 */
export function useMatchSocket(
  matchId,
  { initialSeq = 0, initialScoreboard = null, token = null, maxBalls = 120 } = {}
) {
  const [balls, setBalls] = useState([]);
  const [chatEvents, setChatEvents] = useState([]);
  const [inningsSummaries, setInningsSummaries] = useState({});
  const [scoreboard, setScoreboard] = useState(initialScoreboard);
  const [status, setStatus] = useState(matchId ? 'connecting' : 'disconnected');
  const [error, setError] = useState('');
  const [lastSeq, setLastSeq] = useState(initialSeq);

  const lastSeqRef = useRef(initialSeq);
  const seenSeqsRef = useRef(new Set());
  const seenChatIdsRef = useRef(new Set());
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const socketRef = useRef(null);
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    setScoreboard(initialScoreboard);
  }, [initialScoreboard]);

  const handleBallEvent = useCallback(
    (event) => {
      const seq = event.seq ?? event.sequenceNumber;
      if (typeof seq !== 'number') return;

      // Deduplicate and ignore already-processed sequences
      if (seq <= lastSeqRef.current || seenSeqsRef.current.has(seq)) {
        return;
      }

      seenSeqsRef.current.add(seq);
      lastSeqRef.current = seq;
      setLastSeq(seq);

      setBalls((prev) => {
        const next = [...prev, event].sort(
          (a, b) => (a.seq ?? a.sequenceNumber) - (b.seq ?? b.sequenceNumber)
        );
        return next.length > maxBalls ? next.slice(next.length - maxBalls) : next;
      });

      setScoreboard((prev) => applyBallToScoreboard(prev, event));

      if (event.isWicket) {
        notifyWicket(event);
      }
    },
    [maxBalls]
  );

  useEffect(() => {
    if (!matchId) {
      setStatus('disconnected');
      return undefined;
    }

    isUnmountedRef.current = false;
    lastSeqRef.current = initialSeq;
    seenSeqsRef.current = new Set();
    seenChatIdsRef.current = new Set();
    setBalls([]);
    setChatEvents([]);
    setLastSeq(initialSeq);
    setError('');

    function connect(isReconnect = false) {
      if (isUnmountedRef.current) return;

      setStatus(isReconnect ? 'reconnecting' : 'connecting');

      const params = new URLSearchParams({
        matchId,
        since: String(lastSeqRef.current),
      });
      if (token) {
        params.set('token', token);
      }

      const wsUrl = `${WS_BASE_URL}/ws?${params.toString()}`;
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        if (isUnmountedRef.current) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setStatus('connected');
        setError('');
      };

      ws.onmessage = (msgEvent) => {
        try {
          const data = JSON.parse(msgEvent.data);
          if (data?.type === 'ball') {
            handleBallEvent(data);
          } else if (data?.type === 'commentary' && data?.seq != null) {
            setBalls((prev) =>
              prev.map((b) =>
                (b.seq ?? b.sequenceNumber) === data.seq
                  ? { ...b, commentary: data.commentary, isAiCommentary: true }
                  : b
              )
            );
          } else if (data?.type === 'innings_summary' && data?.summary) {
            setInningsSummaries((prev) => ({
              ...prev,
              [data.inningsNumber]: data.summary,
            }));
          } else if (data?.type === 'chat' && data?.id) {
            if (!seenChatIdsRef.current.has(data.id)) {
              seenChatIdsRef.current.add(data.id);
              setChatEvents((prev) => [...prev.slice(-99), data]);
            }
          }
        } catch {
          // Ignore malformed server frames
        }
      };

      ws.onerror = () => {
        if (!isUnmountedRef.current) {
          setError('WebSocket connection error');
        }
      };

      ws.onclose = () => {
        if (isUnmountedRef.current) return;
        setStatus('reconnecting');

        const attempt = reconnectAttemptRef.current;
        reconnectAttemptRef.current += 1;
        const delay = Math.min(1000 * 2 ** attempt, MAX_RECONNECT_DELAY_MS);

        reconnectTimerRef.current = setTimeout(() => {
          connect(true);
        }, delay);
      };
    }

    connect(false);

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [matchId, initialSeq, token, handleBallEvent]);

  return {
    balls,
    chatEvents,
    inningsSummaries,
    scoreboard,
    status,
    error,
    lastSeq,
  };
}
