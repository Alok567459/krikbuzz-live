import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/health.routes.js';

/**
 * Creates and configures the Express application.
 * @param {{ frontendUrl: string, nodeEnv?: string }} config
 */
export function createApp(config) {
  const app = express();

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

  // Routes
  app.use('/api', healthRoutes);

  // 404 & centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
