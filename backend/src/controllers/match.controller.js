import { getBallsSince, listMatches, simulateStep } from '../services/match.service.js';

export function createMatchController({ matchService } = {}) {
  const service = matchService ?? { listMatches, getBallsSince, simulateStep };

  return {
    async list(_req, res, next) {
      try {
        const matches = await service.listMatches();
        return res.status(200).json({ matches });
      } catch (err) {
        return next(err);
      }
    },

    async getBalls(req, res, next) {
      try {
        const { id } = req.params;
        const { since } = req.query;
        const result = await service.getBallsSince(id, since);
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },

    async simulate(req, res, next) {
      try {
        const { id } = req.params;
        const outcomeOverride =
          req.body && Object.keys(req.body).length > 0 ? req.body : null;
        const result = await service.simulateStep(id, outcomeOverride);
        return res.status(201).json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
