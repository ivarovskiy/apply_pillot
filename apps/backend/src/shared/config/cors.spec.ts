import { EnvSchema } from './env.schema';
import { buildCorsOptions } from './cors';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5433/db?schema=public',
  JWT_ACCESS_SECRET: '0123456789abcdef0',
  JWT_REFRESH_SECRET: '0123456789abcdef1',
  S3_ENDPOINT: 'http://localhost:9000',
  S3_BUCKET: 'applypilot',
  S3_ACCESS_KEY: 'minioadmin',
  S3_SECRET_KEY: 'minioadmin',
};

describe('CORS_ORIGINS env', () => {
  it('defaults to the Vite dev origin', () => {
    const parsed = EnvSchema.safeParse({ ...base });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.CORS_ORIGINS).toBe('http://localhost:5173');
  });
});

describe('buildCorsOptions', () => {
  it('allows the configured origins, the required methods and headers, no credentials', () => {
    const options = buildCorsOptions(['http://localhost:5173']);
    expect(options.origin).toEqual(['http://localhost:5173']);
    expect(options.allowedHeaders).toEqual(['Content-Type', 'Authorization']);
    expect(options.methods).toEqual(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
    expect(options.credentials).toBe(false);
  });
});
