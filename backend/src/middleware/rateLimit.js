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
