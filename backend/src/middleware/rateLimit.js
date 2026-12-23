import rateLimit from 'express-rate-limit';

/**
 * Stricter rate limiter for authentication endpoints to deter brute-force attacks.
 */
export function createAuthRateLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many authentication attempts, please try again later.',
    },
  });
}

/**
 * Atomic per-user sliding-window rate limiter for chat messages.
 * Synchronous check+record ensures accuracy under concurrent requests.
 */
export function createUserChatRateLimiter({ maxMessages = 5, windowMs = 10000 } = {}) {
  const userTimestamps = new Map();

  return {
    consume(userId, now = Date.now()) {
      const cutoff = now - windowMs;
      const existing = userTimestamps.get(userId) ?? [];
      const recent = existing.filter((ts) => ts > cutoff);

      if (recent.length >= maxMessages) {
        userTimestamps.set(userId, recent);
        const oldest = recent[0];
        const retryAfterMs = Math.max(100, oldest + windowMs - now);
        return { allowed: false, retryAfterMs };
      }

      recent.push(now);
      userTimestamps.set(userId, recent);
      return { allowed: true, remaining: maxMessages - recent.length };
    },
  };
}
