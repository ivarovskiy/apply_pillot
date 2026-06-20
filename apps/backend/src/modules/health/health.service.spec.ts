import { HealthService } from './health.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { AppConfigService } from '../../shared/config/config.service';

const makeConfig = (): AppConfigService => ({ version: '0.0.0' }) as unknown as AppConfigService;

describe('HealthService', () => {
  it('reports ok when db and redis are healthy', async () => {
    const prisma = {
      $queryRawUnsafe: jest.fn().mockResolvedValue([{ ok: 1 }]),
    } as unknown as PrismaService;
    const redis = { ping: jest.fn().mockResolvedValue('PONG') } as unknown as RedisService;

    const report = await new HealthService(prisma, redis, makeConfig()).check();

    expect(report).toEqual({ status: 'ok', db: 'ok', redis: 'ok', version: '0.0.0' });
  });

  it('reports degraded when the database is down', async () => {
    const prisma = {
      $queryRawUnsafe: jest.fn().mockRejectedValue(new Error('down')),
    } as unknown as PrismaService;
    const redis = { ping: jest.fn().mockResolvedValue('PONG') } as unknown as RedisService;

    const report = await new HealthService(prisma, redis, makeConfig()).check();

    expect(report.status).toBe('degraded');
    expect(report.db).toBe('down');
    expect(report.redis).toBe('ok');
  });

  it('reports degraded when redis is down', async () => {
    const prisma = {
      $queryRawUnsafe: jest.fn().mockResolvedValue([{ ok: 1 }]),
    } as unknown as PrismaService;
    const redis = {
      ping: jest.fn().mockRejectedValue(new Error('down')),
    } as unknown as RedisService;

    const report = await new HealthService(prisma, redis, makeConfig()).check();

    expect(report.status).toBe('degraded');
    expect(report.redis).toBe('down');
  });
});
