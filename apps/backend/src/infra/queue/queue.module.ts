import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { AppConfigService } from '../../shared/config/config.service';

export const QUEUE_RESUME_PARSE = 'resume-parse';
export const QUEUE_VACANCY_EXTRACT = 'vacancy-extract';
export const QUEUE_MATCH_ANALYZE = 'match-analyze';

/**
 * Registers the BullMQ connection (Redis) for the whole app. Producers import
 * `BullModule.registerQueue` per queue; the worker process registers the
 * matching `@Processor`. No processors are registered here.
 */
@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        // Keyspace prefix shared by producers (registerQueue) and the worker
        // (@Processor). Isolating it per environment keeps e2e queues hermetic
        // so a competing worker on the same Redis can't consume their jobs.
        prefix: config.bullPrefix,
        connection: {
          host: config.redisHost,
          port: config.redisPort,
          maxRetriesPerRequest: null,
        },
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}
