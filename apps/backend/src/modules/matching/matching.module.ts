import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_MATCH_ANALYZE } from '../../infra/queue/queue.module';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { MatchingController } from './matching.controller';
import { MatchingService } from './matching.service';
import { VacancyMatchesController } from './vacancy-matches.controller';

@Module({
  imports: [AuthModule, JobsModule, BullModule.registerQueue({ name: QUEUE_MATCH_ANALYZE })],
  controllers: [MatchingController, VacancyMatchesController],
  providers: [MatchingService],
})
export class MatchingModule {}
