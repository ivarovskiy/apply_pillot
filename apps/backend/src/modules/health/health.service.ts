import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../shared/config/config.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';

export type ComponentHealth = 'ok' | 'down';

export interface HealthReport {
  status: 'ok' | 'degraded';
  db: ComponentHealth;
  redis: ComponentHealth;
  version: string;
}

@Injectable()
export class HealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: AppConfigService,
  ) {}

  async check(): Promise<HealthReport> {
    const [db, redis] = await Promise.all([this.checkDb(), this.checkRedis()]);
    const status = db === 'ok' && redis === 'ok' ? 'ok' : 'degraded';
    return { status, db, redis, version: this.config.version };
  }

  private async checkDb(): Promise<ComponentHealth> {
    try {
      await this.prisma.$queryRawUnsafe('SELECT 1');
      return 'ok';
    } catch {
      return 'down';
    }
  }

  private async checkRedis(): Promise<ComponentHealth> {
    try {
      const pong = await this.redis.ping();
      return pong === 'PONG' ? 'ok' : 'down';
    } catch {
      return 'down';
    }
  }
}
