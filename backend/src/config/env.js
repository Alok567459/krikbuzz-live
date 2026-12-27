import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters (32+ recommended in production)'),
  JWT_EXPIRES_IN: z.string().min(1).default('24h'),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(10000).default(3000),
  RUN_SIMULATOR: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  WS_REQUIRE_AUTH: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  WS_HEARTBEAT_INTERVAL_MS: z.coerce.number().int().min(1000).max(120000).default(30000),
  WS_MAX_CONNECTIONS: z.coerce.number().int().min(10).max(5000).default(500),
  REDIS_URL: z.string().optional().default(''),
  GEMINI_API_KEY: z.string().optional().default(''),
});

/**
 * Validates required backend environment variables at startup.
 * Fails fast with a clear error (without printing secret values) if invalid.
 */
export function loadEnv() {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  return parsed.data;
}
