import { Router } from 'express';
import { createAiController } from '../controllers/ai.controller.js';
import { createChatController } from '../controllers/chat.controller.js';
import { createMatchController } from '../controllers/match.controller.js';
import { createPredictionController } from '../controllers/prediction.controller.js';
import { validateRequest } from '../middleware/validate.js';
import { askMatchSchema } from '../validators/ai.validator.js';
import { createChatSchema, getChatHistorySchema } from '../validators/chat.validator.js';
import { getBallsSchema, simulateBallSchema } from '../validators/match.validator.js';
import {
  createPredictionSchema,
  leaderboardSchema,
} from '../validators/prediction.validator.js';

/**
 * Creates match, ball, prediction, leaderboard, chat, and AI routes mounted at /api/matches.
 */
export function createMatchRoutes({
  authMiddleware,
  requireAdmin,
  matchService,
  predictionService,
  chatService,
  aiService,
}) {
  const router = Router();
  const controller = createMatchController({ matchService });
  const predictionController = createPredictionController({ predictionService });
  const chatController = chatService ? createChatController({ chatService }) : null;
  const aiController = createAiController({ aiService });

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

  router.post('/:id/ask', validateRequest(askMatchSchema), aiController.ask);

  return router;
}
