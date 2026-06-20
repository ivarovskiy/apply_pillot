import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_RESUME_PARSE } from '../../infra/queue/queue.module';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';

@Module({
  imports: [AuthModule, JobsModule, BullModule.registerQueue({ name: QUEUE_RESUME_PARSE })],
  controllers: [ResumesController],
  providers: [ResumesService],
})
export class ResumesModule {}
