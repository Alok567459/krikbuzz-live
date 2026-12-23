import { z } from 'zod';
import { matchIdParamSchema } from './match.validator.js';

export const createChatSchema = {
  params: matchIdParamSchema.params,
  body: z.object({
    text: z
      .string({ required_error: 'Message text is required' })
      .trim()
      .min(1, 'Message cannot be empty')
      .max(500, 'Message must be at most 500 characters'),
  }),
};

export const getChatHistorySchema = {
  params: matchIdParamSchema.params,
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
};
