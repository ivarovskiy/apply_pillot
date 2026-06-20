import { z } from 'zod';

const BaseEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BACKEND_PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  // Comma-separated browser origins allowed to call the API (CORS). Defaults to
  // the Vite dev server origin so the local frontend works out of the box.
  CORS_ORIGINS: z.string().default('http://localhost:5173'),

  DATABASE_URL: z.string().url(),

  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  // BullMQ Redis keyspace prefix. Default matches BullMQ's own default; e2e runs
  // set a unique value so their queues/workers are isolated from any other worker
  // (e.g. a `worker:dev` process) sharing the same Redis instance.
  BULLMQ_PREFIX: z.string().min(1).default('bull'),

  // Auth (required from Phase 1 Stage 1 onward).
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(2592000),

  // Storage (required from Phase 1 Stage 3A onward).
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().default(10_485_760),
  UPLOAD_URL_TTL: z.coerce.number().int().positive().default(900),

  // AI providers (stub by default; OpenAI is opt-in per task).
  RESUME_PARSE_PROVIDER: z.enum(['stub', 'openai']).default('stub'),
  VACANCY_EXTRACT_PROVIDER: z.enum(['stub', 'openai']).default('stub'),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),

  ANTHROPIC_API_KEY: z.string().optional(),
});

export const EnvSchema = BaseEnvSchema.refine(
  (env) => {
    const needsKey =
      env.RESUME_PARSE_PROVIDER === 'openai' || env.VACANCY_EXTRACT_PROVIDER === 'openai';
    return !needsKey || Boolean(env.OPENAI_API_KEY);
  },
  {
    message: 'OPENAI_API_KEY is required when an AI provider is set to openai',
    path: ['OPENAI_API_KEY'],
  },
);

export type AppEnv = z.infer<typeof EnvSchema>;
