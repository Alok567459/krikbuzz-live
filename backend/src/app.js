import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { prisma } from './db/prisma.js';
import { authenticate, requireRole } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthRoutes } from './routes/auth.routes.js';
import healthRoutes from './routes/health.routes.js';
import { createMatchRoutes } from './routes/match.routes.js';
import { createChatService } from './services/chat.service.js';
import { getBallsSince, listMatches, simulateStep } from './services/match.service.js';

/**
 * Creates and configures the Express application.
 * @param {{
 *   frontendUrl: string,
 *   jwtSecret: string,
 *   jwtExpiresIn?: string,
 *   nodeEnv?: string,
 *   userRepo?: object,
 *   matchService?: object,
 *   chatService?: object,
 *   aiService?: object,
 *   onBallCommitted?: (result: object) => void,
 *   onChatCommitted?: (chatDto: object) => void,
 *   authRateLimitMax?: number,
 * }} config
 */
export function createApp(config) {
  const app = express();
  if (config.trustProxy || config.nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }
  const userRepo = config.userRepo ?? prisma.user;
  const authMiddleware = authenticate({ jwtSecret: config.jwtSecret });

  // Security headers
  app.use(helmet());

  // Strict CORS configuration using environment variable
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (e.g., curl, health checks) with no Origin header
        if (!origin || origin === config.frontendUrl) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })
  );

  // Global rate limiting
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests, please try again later.' },
    })
  );

  // Request body size limits
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  // Public routes
  app.use('/api', healthRoutes);
  app.use(
    '/api/auth',
    createAuthRoutes({
      userRepo,
      jwtSecret: config.jwtSecret,
      jwtExpiresIn: config.jwtExpiresIn ?? '24h',
      authRateLimitMax:
        config.authRateLimitMax ?? (config.nodeEnv === 'production' ? 15 : 100),
    })
  );

  const defaultMatchService = {
    listMatches,
    getBallsSince,
    simulateStep: (matchId, outcomeOverride) =>
      simulateStep(matchId, outcomeOverride, prisma, config.onBallCommitted),
  };

  const defaultChatService =
    config.chatService ??
    createChatService({
      db: prisma,
      onChatCommitted: config.onChatCommitted,
    });

  // Match, Ball, Prediction, Chat & AI routes
  app.use(
    '/api/matches',
    createMatchRoutes({
      authMiddleware,
      requireAdmin: requireRole('admin'),
      matchService: config.matchService ?? defaultMatchService,
      chatService: defaultChatService,
      aiService: config.aiService,
    })
  );

  // Admin-only verification endpoint (protected by JWT + server-side RBAC)
  app.get('/api/admin/status', authMiddleware, requireRole('admin'), (req, res) => {
    res.status(200).json({
      status: 'ok',
      role: req.user.role,
    });
  });

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
