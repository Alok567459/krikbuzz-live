import {
  getMatchLeaderboard,
  getUserMatchPredictions,
  submitPrediction,
} from '../services/prediction.service.js';

export function createPredictionController({ predictionService } = {}) {
  const service = predictionService ?? {
    submitPrediction,
    getMatchLeaderboard,
    getUserMatchPredictions,
  };

  return {
    async create(req, res, next) {
      try {
        const result = await service.submitPrediction({
          userId: req.user.id,
          matchId: req.params.id,
          innings: req.body.innings,
          over: req.body.over,
          bucket: req.body.bucket,
        });
        return res.status(201).json(result);
      } catch (err) {
        return next(err);
      }
    },

    async listMine(req, res, next) {
      try {
        const result = await service.getUserMatchPredictions(req.user.id, req.params.id);
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },

    async leaderboard(req, res, next) {
      try {
        const result = await service.getMatchLeaderboard(req.params.id);
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  };
}
