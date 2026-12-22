import { Router } from 'express';
import { createMatchController } from '../controllers/match.controller.js';
import { validateRequest } from '../middleware/validate.js';
import { getBallsSchema, simulateBallSchema } from '../validators/match.validator.js';

/**
 * Creates match and ball routes mounted at /api/matches.
 */
export function createMatchRoutes({ authMiddleware, requireAdmin, matchService }) {
  const router = Router();
  const controller = createMatchController({ matchService });

  router.get('/', controller.list);
  router.get('/:id/balls', validateRequest(getBallsSchema), controller.getBalls);
  router.post(
    '/:id/simulate',
    authMiddleware,
    requireAdmin,
    validateRequest(simulateBallSchema),
    controller.simulate
  );

  return router;
}
