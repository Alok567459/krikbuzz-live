import { prisma } from '../db/prisma.js';
import { createUserChatRateLimiter } from '../middleware/rateLimit.js';
import { AppError } from '../utils/appError.js';
import { moderateChatMessage } from './moderation.service.js';

function formatChatDto(record) {
  return {
    id: record.id,
    matchId: record.matchId,
    userId: record.userId,
    userName: record.user?.name ?? 'Fan',
    text: record.message,
    createdAt: record.createdAt,
  };
}

/**
 * Creates a chat service instance with its own atomic per-user rate limiter
 * (5 messages per 10 seconds) and moderation pipeline.
 */
export function createChatService({
  db = prisma,
  rateLimiter = createUserChatRateLimiter({ maxMessages: 5, windowMs: 10000 }),
  moderator = moderateChatMessage,
  onChatCommitted = null,
} = {}) {
  return {
    async postMessage({ userId, matchId, text }) {
      const trimmed = text.trim();
      if (!trimmed || trimmed.length > 500) {
        throw new AppError('Message must be between 1 and 500 characters', 400);
      }

      // 1. Atomic rate limit check BEFORE any async work or AI moderation
      const rateResult = rateLimiter.consume(userId);
      if (!rateResult.allowed) {
        const retrySec = Math.ceil(rateResult.retryAfterMs / 1000);
        throw new AppError(
          `Rate limit exceeded: max 5 messages per 10 seconds. Try again in ${retrySec}s.`,
          429
        );
      }

      // 2. Verify match exists
      const match = await db.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });
      if (!match) {
        throw new AppError(`Match "${matchId}" not found`, 404);
      }

      // 3. Moderate content (reject abusive/hateful/threatening with HTTP 422)
      const modResult = await moderator(trimmed);
      if (!modResult.allowed) {
        throw new AppError(
          modResult.reason || 'Message rejected by content moderation',
          422
        );
      }

      // 4. Persist to PostgreSQL
      const created = await db.chatMessage.create({
        data: {
          userId,
          matchId,
          message: trimmed,
          isFlagged: false,
        },
        include: {
          user: { select: { id: true, name: true } },
        },
      });

      const dto = formatChatDto(created);

      // 5. Broadcast to match WebSocket subscribers
      if (typeof onChatCommitted === 'function') {
        onChatCommitted(dto);
      }

      return { message: dto };
    },

    async getRecentMessages(matchId, limit = 50) {
      const match = await db.match.findUnique({
        where: { id: matchId },
        select: { id: true },
      });
      if (!match) {
        throw new AppError(`Match "${matchId}" not found`, 404);
      }

      const rows = await db.chatMessage.findMany({
        where: { matchId, isFlagged: false },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        include: {
          user: { select: { id: true, name: true } },
        },
      });

      // Return in chronological ascending order
      return { messages: rows.reverse().map(formatChatDto) };
    },
  };
}
