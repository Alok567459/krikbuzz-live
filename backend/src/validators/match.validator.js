import { z } from 'zod';

export const matchIdParamSchema = {
  params: z.object({
    id: z.string().trim().min(1, 'Match ID is required').max(100),
  }),
};

export const getBallsSchema = {
  params: matchIdParamSchema.params,
  query: z.object({
    since: z.coerce.number().int().min(0).default(0),
  }),
};

export const simulateBallSchema = {
  params: matchIdParamSchema.params,
  body: z
    .object({
      runsScored: z.number().int().min(0).max(6).optional(),
      extraRuns: z.number().int().min(0).max(6).optional(),
      extraType: z.enum(['wide', 'no_ball', 'bye', 'leg_bye']).nullable().optional(),
      isWicket: z.boolean().optional(),
      wicketType: z.string().trim().max(50).nullable().optional(),
      commentary: z.string().trim().max(300).optional(),
    })
    .optional(),
};
