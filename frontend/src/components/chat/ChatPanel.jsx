import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { fetchChatHistory, postChatMessage } from '../../services/api.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

export function ChatPanel({ matchId, token, wsStatus, liveChatEvents }) {
  const { user } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState({ type: '', message: '' });
  const listEndRef = useRef(null);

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
    <Card className="flex flex-col space-y-3.5">
      <div className="flex items-center justify-between border-b border-sand pb-3">
        <h3 className="font-display text-base font-semibold text-charcoal">Fan Lounge</h3>
        <Badge variant={connBadge.variant}>{connBadge.text}</Badge>
      </div>

      {loading ? (
        <div className="py-8 text-center text-xs text-charcoal-muted">Loading chat history...</div>
      ) : loadError ? (
        <div role="alert" className="py-4 text-center text-xs text-rose-700">
          {loadError}
        </div>
      ) : messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-sand bg-ivory py-8 text-center text-xs text-charcoal-subtle">
          No messages yet. Cheer on your team!
        </div>
      ) : (
        <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((m) => {
            const isMine = user?.id && m.userId === user.id;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border px-3.5 py-2 text-xs ${
                    isMine
                      ? 'border-sage-soft bg-forest-soft text-charcoal'
                      : 'border-sand bg-ivory text-charcoal'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-forest">
                      {isMine ? `${m.userName} (You)` : m.userName}
                    </span>
                    <span className="tabular-nums text-[10px] text-charcoal-subtle">
                      {new Date(m.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 break-words leading-relaxed text-charcoal">{m.text}</p>
                </div>
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>
      )}

      {sendError.message ? (
        <div
          role="alert"
          className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
            sendError.type === 'moderation'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : sendError.type === 'ratelimit'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {sendError.message}
        </div>
      ) : null}

      {!token ? (
        <p className="rounded-xl border border-sand bg-ivory px-3.5 py-2.5 text-xs text-charcoal-muted">
          Sign in to join the live fan conversation.
        </p>
      ) : (
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            maxLength={500}
            aria-label="Fan chat message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Share your reaction to the over..."
            className="flex-1 rounded-xl border border-sand bg-ivory px-3.5 py-2 text-xs text-charcoal placeholder-charcoal-subtle focus:border-forest focus:bg-cream focus:outline-none"
          />
          <Button type="submit" disabled={sending || !text.trim()}>
            {sending ? 'Sending...' : 'Send'}
          </Button>
        </form>
      )}
    </Card>
  );
}
