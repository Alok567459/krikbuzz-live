import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchChatHistory, postChatMessage } from '../../services/api.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

export function ChatPanel({ matchId, token, wsStatus, liveChatEvents }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState({ type: '', message: '' });
  const listEndRef = useRef(null);

  // Load recent chat history on mount or WebSocket reconnect
  useEffect(() => {
    if (!matchId) return;
    let cancelled = false;
    setLoading(true);

    fetchChatHistory(matchId, 50)
      .then((data) => {
        if (!cancelled) {
          setHistory(data.messages ?? []);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load chat');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [matchId, wsStatus === 'connected']);

  const messages = useMemo(() => {
    const byId = new Map();
    for (const m of history) {
      byId.set(m.id, m);
    }
    for (const m of liveChatEvents) {
      byId.set(m.id, m);
    }
    return [...byId.values()].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  }, [history, liveChatEvents]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !token || !matchId) return;

    setSending(true);
    setSendError({ type: '', message: '' });

    try {
      const data = await postChatMessage(matchId, trimmed, token);
      if (data?.message) {
        setHistory((prev) => [...prev, data.message]);
      }
      setText('');
    } catch (err) {
      const status = err?.status;
      if (status === 422) {
        setSendError({
          type: 'moderation',
          message: `Moderation: ${err.message}`,
        });
      } else if (status === 429) {
        setSendError({
          type: 'ratelimit',
          message: `Rate limit: ${err.message}`,
        });
      } else {
        setSendError({
          type: 'error',
          message: err instanceof Error ? err.message : 'Failed to send message',
        });
      }
    } finally {
      setSending(false);
    }
  }

  const connBadge =
    wsStatus === 'connected'
      ? { variant: 'success', text: 'Live Chat' }
      : wsStatus === 'reconnecting'
        ? { variant: 'warning', text: 'Reconnecting...' }
        : { variant: 'neutral', text: 'Connecting...' };

  return (
    <Card className="flex flex-col space-y-3">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="text-base font-semibold text-white">Fan Chat</h3>
        <Badge variant={connBadge.variant}>{connBadge.text}</Badge>
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-slate-400">Loading chat history...</div>
      ) : loadError ? (
        <div className="py-4 text-center text-xs text-rose-400">{loadError}</div>
      ) : messages.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          No messages yet. Cheer on your team!
        </div>
      ) : (
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className="rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-emerald-400">{m.userName}</span>
                <span className="text-[11px] text-slate-500">
                  {new Date(m.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-0.5 break-words text-slate-200">{m.text}</p>
            </div>
          ))}
          <div ref={listEndRef} />
        </div>
      )}

      {sendError.message ? (
        <div
          role="alert"
          className={`rounded-lg border px-3 py-2 text-xs ${
            sendError.type === 'moderation'
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-300'
              : sendError.type === 'ratelimit'
                ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                : 'border-rose-500/40 bg-rose-950/30 text-rose-300'
          }`}
        >
          {sendError.message}
        </div>
      ) : null}

      {!token ? (
        <p className="text-xs text-slate-400">Sign in above to join the live fan chat.</p>
      ) : (
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something about the match..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <Button type="submit" disabled={sending || !text.trim()}>
            {sending ? 'Sending...' : 'Send'}
          </Button>
        </form>
      )}
    </Card>
  );
}
