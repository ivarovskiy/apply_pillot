import { Injectable } from '@nestjs/common';
import { env } from './env';
import type { AppEnv } from './env.schema';

@Injectable()
export class AppConfigService {
  private readonly env: AppEnv = env;

  get nodeEnv(): AppEnv['NODE_ENV'] {
    return this.env.NODE_ENV;
  }

  get port(): number {
    return this.env.BACKEND_PORT;
  }

  get apiPrefix(): string {
    return this.env.API_PREFIX;
  }

  /** Browser origins allowed to call the API (CORS allow-list). */
  get corsOrigins(): string[] {
    return this.env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);
  }

  get databaseUrl(): string {
    return this.env.DATABASE_URL;
  }

  get redisHost(): string {
    return this.env.REDIS_HOST;
  }

  get redisPort(): number {
    return this.env.REDIS_PORT;
  }

  get bullPrefix(): string {
    return this.env.BULLMQ_PREFIX;
  }

  get version(): string {
    return process.env.npm_package_version ?? '0.0.0';
  }

  get jwtAccessSecret(): string {
    return this.env.JWT_ACCESS_SECRET;
  }

  get jwtRefreshSecret(): string {
    return this.env.JWT_REFRESH_SECRET;
  }

  get jwtAccessTtl(): number {
    return this.env.JWT_ACCESS_TTL;
  }

  get jwtRefreshTtl(): number {
    return this.env.JWT_REFRESH_TTL;
  }

  get s3Endpoint(): string {
    return this.env.S3_ENDPOINT;
  }

  get s3Region(): string {
    return this.env.S3_REGION;
  }

  get s3Bucket(): string {
    return this.env.S3_BUCKET;
  }

  get s3AccessKey(): string {
    return this.env.S3_ACCESS_KEY;
  }

  get s3SecretKey(): string {
    return this.env.S3_SECRET_KEY;
  }

  get s3ForcePathStyle(): boolean {
    return this.env.S3_FORCE_PATH_STYLE;
  }

  get maxUploadSizeBytes(): number {
    return this.env.MAX_UPLOAD_SIZE_BYTES;
  }

  get uploadUrlTtl(): number {
    return this.env.UPLOAD_URL_TTL;
  }

  get resumeParseProvider(): 'stub' | 'openai' {
    return this.env.RESUME_PARSE_PROVIDER;
  }

  get vacancyExtractProvider(): 'stub' | 'openai' {
    return this.env.VACANCY_EXTRACT_PROVIDER;
  }

  get openaiApiKey(): string | undefined {
    return this.env.OPENAI_API_KEY;
  }

  get openaiModel(): string {
    return this.env.OPENAI_MODEL;
  }
}
