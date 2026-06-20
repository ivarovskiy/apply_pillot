import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job as BullJob } from 'bullmq';
import { QUEUE_VACANCY_EXTRACT } from '../../../infra/queue/queue.module';
import { VacancyExtractRunner } from './vacancy-extract.runner';

export interface ExtractRequirementsJobData {
  jobId: string;
  vacancyId: string;
}

/** BullMQ worker for the vacancy-extract queue. Registered only in the worker process. */
@Processor(QUEUE_VACANCY_EXTRACT)
export class ExtractRequirementsProcessor extends WorkerHost {
  constructor(private readonly runner: VacancyExtractRunner) {
    super();
  }

  async process(job: BullJob<ExtractRequirementsJobData>): Promise<void> {
    await this.runner.run(job.data.jobId, job.data.vacancyId);
  }
}
