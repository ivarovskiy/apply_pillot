import { resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { EnvSchema, type AppEnv } from './env.schema';

// Load the repo-root .env (pnpm runs scripts with cwd = package dir), then any
// local .env without overriding. Validation runs at import time → fail fast.
loadDotenv({ path: resolve(process.cwd(), '../../.env') });
loadDotenv();

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env: AppEnv = parsed.data;
