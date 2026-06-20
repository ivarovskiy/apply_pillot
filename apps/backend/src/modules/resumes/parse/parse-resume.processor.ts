import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job as BullJob } from 'bullmq';
import { QUEUE_RESUME_PARSE } from '../../../infra/queue/queue.module';
import { ResumeParseRunner } from './resume-parse.runner';

export interface ParseResumeJobData {
  jobId: string;
  resumeId: string;
}

/** BullMQ worker for the resume-parse queue. Registered only in the worker process. */
@Processor(QUEUE_RESUME_PARSE)
export class ParseResumeProcessor extends WorkerHost {
  constructor(private readonly runner: ResumeParseRunner) {
    super();
  }

  async process(job: BullJob<ParseResumeJobData>): Promise<void> {
    await this.runner.run(job.data.jobId, job.data.resumeId);
  }
}
