import type { JobStatus, JobType } from '../enums/job';

/** Returned (202) when a controller enqueues async work. */
export interface JobAccepted {
  jobId: string;
  jobType: JobType;
  status: JobStatus;
  resource: { type: string; id: string };
}

/** Polling response read from the durable Job table (not BullMQ). */
export interface JobStatusDto {
  id: string;
  type: JobType;
  status: JobStatus;
  queue: string;
  attempts: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  result: Record<string, unknown> | null;
  error: string | null;
}
