import { askMatchQuestion } from '../services/ai.service.js';

export function createAiController({ aiService } = {}) {
  const service = aiService ?? { askMatchQuestion };

  return {
    async ask(req, res, next) {
      try {
        const result = await service.askMatchQuestion({
          matchId: req.params.id,
          question: req.body.question,
        });
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
