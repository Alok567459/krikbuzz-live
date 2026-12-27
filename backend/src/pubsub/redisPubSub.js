import Redis from 'ioredis';

const DEFAULT_CHANNEL = 'krikbuzz:events';
const MAX_SEEN_KEYS = 5000;

function getEventDedupeKey(event) {
  if (!event || !event.type) return null;
  if (event.type === 'ball') return `ball:${event.matchId}:${event.seq}`;
  if (event.type === 'commentary') return `commentary:${event.matchId}:${event.seq}`;
  if (event.type === 'chat') return `chat:${event.matchId}:${event.id}`;
  if (event.type === 'innings_summary') {
    return `innings_summary:${event.matchId}:${event.inningsNumber}:${event.cycle ?? 1}`;
  }
  return null;
}

/**
 * Creates a Pub/Sub event bus backed by Redis when `redisUrl` is configured,
 * or an in-process fallback when running single-instance without Redis.
 * Guarantees deduplication, ball sequence ordering, and safe reconnect handling.
 */
export function createEventBus({
  redisUrl = '',
  channel = DEFAULT_CHANNEL,
  createRedisClient = (url) =>
    new Redis(url, {
      retryStrategy: (times) => Math.min(times * 250, 5000),
      maxRetriesPerRequest: null,
      lazyConnect: false,
    }),
  onEvent,
} = {}) {
  const seenKeys = new Set();
  const seenQueue = [];
  const lastBallSeqByMatch = new Map();

  let pub = null;
  let sub = null;
  let isSubReady = false;
  let isPubReady = false;
  let isClosed = false;

  function markSeen(key) {
    if (!key) return true;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    seenQueue.push(key);
    if (seenQueue.length > MAX_SEEN_KEYS) {
      const oldest = seenQueue.shift();
      seenKeys.delete(oldest);
    }
    return true;
  }

  function handleIncoming(event) {
    if (!event || typeof event !== 'object') return false;

    const key = getEventDedupeKey(event);
    if (!markSeen(key)) {
      return false;
    }

    if (event.type === 'ball' && typeof event.seq === 'number') {
      const prevSeq = lastBallSeqByMatch.get(event.matchId) ?? 0;
      if (event.seq <= prevSeq) {
        return false;
      }
      lastBallSeqByMatch.set(event.matchId, event.seq);
    }

    if (typeof onEvent === 'function') {
      onEvent(event);
    }
    return true;
  }

  if (redisUrl) {
    pub = createRedisClient(redisUrl);
    sub = createRedisClient(redisUrl);

    pub.on('ready', () => {
      isPubReady = true;
    });
    pub.on('close', () => {
      isPubReady = false;
    });
    pub.on('error', (err) => {
      isPubReady = false;
      console.error('[RedisPub] Connection error:', err?.message || 'Unknown error');
    });

    sub.on('ready', () => {
      isSubReady = true;
    });
    sub.on('close', () => {
      isSubReady = false;
    });
    sub.on('error', (err) => {
      isSubReady = false;
      console.error('[RedisSub] Connection error:', err?.message || 'Unknown error');
    });

    sub.subscribe(channel).catch((err) => {
      console.error('[RedisSub] Subscribe failed:', err?.message || 'Unknown error');
    });

    sub.on('message', (msgChannel, rawPayload) => {
      if (msgChannel !== channel || isClosed) return;
      try {
        const parsed = JSON.parse(rawPayload);
        handleIncoming(parsed);
      } catch {
        // Ignore malformed messages
      }
    });
  }

  async function publish(event) {
    if (isClosed) return;

    if (pub && isPubReady) {
      try {
        await pub.publish(channel, JSON.stringify(event));
        return;
      } catch (err) {
        console.error('[RedisPub] Publish failed, falling back locally:', err?.message || err);
      }
    }

    // Fallback: dispatch to local instance when Redis is not configured or temporarily offline
    handleIncoming(event);
  }

  async function close() {
    isClosed = true;
    const tasks = [];
    if (sub) {
      tasks.push(sub.quit().catch(() => sub.disconnect()));
    }
    if (pub) {
      tasks.push(pub.quit().catch(() => pub.disconnect()));
    }
    await Promise.all(tasks);
  }

  return {
    publish,
    close,
    isRedisEnabled: () => Boolean(redisUrl),
    getStatus: () => ({
      redisEnabled: Boolean(redisUrl),
      pubReady: isPubReady,
      subReady: isSubReady,
    }),
  };
}
