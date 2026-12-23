import { z } from 'zod';
import { matchIdParamSchema } from './match.validator.js';

export const askMatchSchema = {
  params: matchIdParamSchema.params,
  body: z.object({
    question: z
      .string({ required_error: 'Question is required' })
      .trim()
      .min(1, 'Question cannot be empty')
      .max(300, 'Question must be at most 300 characters'),
  }),
};
