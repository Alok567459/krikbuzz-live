import { Router } from 'express';
import { createMatchController } from '../controllers/match.controller.js';
import { createPredictionController } from '../controllers/prediction.controller.js';
import { validateRequest } from '../middleware/validate.js';
import { getBallsSchema, simulateBallSchema } from '../validators/match.validator.js';
import {
  createPredictionSchema,
  leaderboardSchema,
} from '../validators/prediction.validator.js';

/**
 * Creates match, ball, prediction, and leaderboard routes mounted at /api/matches.
 */
export function createMatchRoutes({
  authMiddleware,
  requireAdmin,
  matchService,
  predictionService,
}) {
  const router = Router();
  const controller = createMatchController({ matchService });
  const predictionController = createPredictionController({ predictionService });

  router.get('/', controller.list);
  router.get('/:id/balls', validateRequest(getBallsSchema), controller.getBalls);
  router.post(
    '/:id/simulate',
    authMiddleware,
    requireAdmin,
    validateRequest(simulateBallSchema),
    controller.simulate
  );

  router.post(
    '/:id/predictions',
    authMiddleware,
    validateRequest(createPredictionSchema),
    predictionController.create
  );
  router.get(
    '/:id/predictions/me',
    authMiddleware,
    validateRequest(leaderboardSchema),
    predictionController.listMine
  );
  router.get(
    '/:id/leaderboard',
    validateRequest(leaderboardSchema),
    predictionController.leaderboard
  );

  return router;
}
