import { z } from 'zod';
import { PREDICTION_BUCKETS } from '../services/prediction.service.js';
import { matchIdParamSchema } from './match.validator.js';

export const createPredictionSchema = {
  params: matchIdParamSchema.params,
  body: z.object({
    innings: z.coerce.number().int().min(1).max(2),
    over: z.coerce.number().int().min(0).max(50),
    bucket: z.enum(PREDICTION_BUCKETS),
  }),
};

export const leaderboardSchema = {
  params: matchIdParamSchema.params,
};
