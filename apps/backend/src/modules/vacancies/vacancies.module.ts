import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_VACANCY_EXTRACT } from '../../infra/queue/queue.module';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { VacanciesController } from './vacancies.controller';
import { VacanciesService } from './vacancies.service';

@Module({
  imports: [AuthModule, JobsModule, BullModule.registerQueue({ name: QUEUE_VACANCY_EXTRACT })],
  controllers: [VacanciesController],
  providers: [VacanciesService],
})
export class VacanciesModule {}
