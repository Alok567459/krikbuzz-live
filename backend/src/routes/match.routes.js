import { Router } from 'express';
import { createChatController } from '../controllers/chat.controller.js';
import { createMatchController } from '../controllers/match.controller.js';
import { createPredictionController } from '../controllers/prediction.controller.js';
import { validateRequest } from '../middleware/validate.js';
import { createChatSchema, getChatHistorySchema } from '../validators/chat.validator.js';
import { getBallsSchema, simulateBallSchema } from '../validators/match.validator.js';
import {
  createPredictionSchema,
  leaderboardSchema,
} from '../validators/prediction.validator.js';

/**
 * Creates match, ball, prediction, leaderboard, and chat routes mounted at /api/matches.
 */
export function createMatchRoutes({
  authMiddleware,
  requireAdmin,
  matchService,
  predictionService,
  chatService,
}) {
  const router = Router();
  const controller = createMatchController({ matchService });
  const predictionController = createPredictionController({ predictionService });
  const chatController = chatService ? createChatController({ chatService }) : null;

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

  if (chatController) {
    router.get('/:id/chat', validateRequest(getChatHistorySchema), chatController.list);
    router.post(
      '/:id/chat',
      authMiddleware,
      validateRequest(createChatSchema),
      chatController.create
    );
  }

  return router;
}
