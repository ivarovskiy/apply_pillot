import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job as BullJob } from 'bullmq';
import { QUEUE_MATCH_ANALYZE } from '../../../infra/queue/queue.module';
import { MatchAnalyzeRunner } from './match-analyze.runner';

export interface AnalyzeMatchJobData {
  jobId: string;
  userId: string;
  resumeId: string;
  vacancyId: string;
  inputHash: string;
}

/** BullMQ worker for the match-analyze queue. Registered only in the worker process. */
@Processor(QUEUE_MATCH_ANALYZE)
export class AnalyzeMatchProcessor extends WorkerHost {
  constructor(private readonly runner: MatchAnalyzeRunner) {
    super();
  }

  async process(job: BullJob<AnalyzeMatchJobData>): Promise<void> {
    await this.runner.run(job.data.jobId, {
      userId: job.data.userId,
      resumeId: job.data.resumeId,
      vacancyId: job.data.vacancyId,
      inputHash: job.data.inputHash,
    });
  }
}
