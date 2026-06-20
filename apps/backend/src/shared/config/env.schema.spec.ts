import { EnvSchema } from './env.schema';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db?schema=public',
  JWT_ACCESS_SECRET: '0123456789abcdef0',
  JWT_REFRESH_SECRET: '0123456789abcdef1',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_BUCKET: 'applypilot',
  S3_ACCESS_KEY: 'minioadmin',
  S3_SECRET_KEY: 'minioadmin',
};

describe('EnvSchema — resume parse provider', () => {
  it('defaults RESUME_PARSE_PROVIDER to stub', () => {
    const parsed = EnvSchema.safeParse({ ...base });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.RESUME_PARSE_PROVIDER).toBe('stub');
  });

  it('accepts openai when an API key is provided', () => {
    const parsed = EnvSchema.safeParse({
      ...base,
      RESUME_PARSE_PROVIDER: 'openai',
      OPENAI_API_KEY: 'sk-test',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.RESUME_PARSE_PROVIDER).toBe('openai');
  });

  it('rejects openai without an API key', () => {
    const parsed = EnvSchema.safeParse({ ...base, RESUME_PARSE_PROVIDER: 'openai' });
    expect(parsed.success).toBe(false);
  });
});

describe('EnvSchema — BullMQ prefix', () => {
  it('defaults BULLMQ_PREFIX to bull', () => {
    const parsed = EnvSchema.safeParse({ ...base });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.BULLMQ_PREFIX).toBe('bull');
  });

  it('accepts an isolated prefix for hermetic e2e runs', () => {
    const parsed = EnvSchema.safeParse({ ...base, BULLMQ_PREFIX: 'applypilot-e2e' });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.BULLMQ_PREFIX).toBe('applypilot-e2e');
  });
});

describe('EnvSchema — vacancy extract provider', () => {
  it('defaults VACANCY_EXTRACT_PROVIDER to stub', () => {
    const parsed = EnvSchema.safeParse({ ...base });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.VACANCY_EXTRACT_PROVIDER).toBe('stub');
  });

  it('accepts openai when an API key is provided', () => {
    const parsed = EnvSchema.safeParse({
      ...base,
      VACANCY_EXTRACT_PROVIDER: 'openai',
      OPENAI_API_KEY: 'sk-test',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.VACANCY_EXTRACT_PROVIDER).toBe('openai');
  });

  it('rejects vacancy openai without an API key', () => {
    const parsed = EnvSchema.safeParse({ ...base, VACANCY_EXTRACT_PROVIDER: 'openai' });
    expect(parsed.success).toBe(false);
  });
});
