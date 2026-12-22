import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { createAuthRateLimiter } from '../middleware/rateLimit.js';
import { validateRequest } from '../middleware/validate.js';
import { loginSchema, signupSchema } from '../validators/auth.validator.js';

/**
 * Creates authentication routes mounted at /api/auth.
 */
export function createAuthRoutes({ userRepo, jwtSecret, jwtExpiresIn, authRateLimitMax }) {
  const router = Router();
  const controller = createAuthController({ userRepo, jwtSecret, jwtExpiresIn });
  const authLimiter = createAuthRateLimiter({ max: authRateLimitMax });

  router.post('/signup', authLimiter, validateRequest(signupSchema), controller.signup);
  router.post('/login', authLimiter, validateRequest(loginSchema), controller.login);

  return router;
}
