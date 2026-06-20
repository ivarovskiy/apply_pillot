import { Injectable, NotFoundException } from '@nestjs/common';
import type { JobStatusDto } from '@applypilot/shared-types';
import type { Job, JobType, Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

interface CreateJobInput {
  userId: string;
  type: JobType;
  queue: string;
  payload: Prisma.InputJsonValue;
}

@Injectable()
export class JobService {
  constructor(private readonly prisma: PrismaService) {}

  create(input: CreateJobInput): Promise<Job> {
    return this.prisma.job.create({
      data: {
        userId: input.userId,
        type: input.type,
        queue: input.queue,
        payload: input.payload,
        status: 'QUEUED',
      },
    });
  }

  markActive(id: string): Promise<Job> {
    return this.prisma.job.update({
      where: { id },
      data: { status: 'ACTIVE', startedAt: new Date(), attempts: { increment: 1 } },
    });
  }

  markCompleted(id: string, result: Prisma.InputJsonValue): Promise<Job> {
    return this.prisma.job.update({
      where: { id },
      data: { status: 'COMPLETED', finishedAt: new Date(), result },
    });
  }

  markFailed(id: string, error: string): Promise<Job> {
    return this.prisma.job.update({
      where: { id },
      data: { status: 'FAILED', finishedAt: new Date(), error },
    });
  }

  /** A QUEUED or ACTIVE parse job for the resume, if one is in flight. */
  findActiveParse(resumeId: string): Promise<Job | null> {
    return this.prisma.job.findFirst({
      where: {
        type: 'PARSE_RESUME',
        status: { in: ['QUEUED', 'ACTIVE'] },
        payload: { path: ['resumeId'], equals: resumeId },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findLatestParse(resumeId: string): Promise<Job | null> {
    return this.prisma.job.findFirst({
      where: { type: 'PARSE_RESUME', payload: { path: ['resumeId'], equals: resumeId } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A QUEUED or ACTIVE requirement-extraction job for the vacancy, if any. */
  findActiveExtract(vacancyId: string): Promise<Job | null> {
    return this.prisma.job.findFirst({
      where: {
        type: 'EXTRACT_REQUIREMENTS',
        status: { in: ['QUEUED', 'ACTIVE'] },
        payload: { path: ['vacancyId'], equals: vacancyId },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findLatestExtract(vacancyId: string): Promise<Job | null> {
    return this.prisma.job.findFirst({
      where: { type: 'EXTRACT_REQUIREMENTS', payload: { path: ['vacancyId'], equals: vacancyId } },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A QUEUED or ACTIVE match-analysis job for the same input hash, if one is in flight. */
  findActiveAnalyze(inputHash: string): Promise<Job | null> {
    return this.prisma.job.findFirst({
      where: {
        type: 'ANALYZE_MATCH',
        status: { in: ['QUEUED', 'ACTIVE'] },
        payload: { path: ['inputHash'], equals: inputHash },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getForUser(userId: string, id: string): Promise<JobStatusDto> {
    const job = await this.prisma.job.findFirst({ where: { id, userId } });
    if (!job) throw new NotFoundException('Job not found');
    return toJobStatusDto(job);
  }
}

function toJobStatusDto(job: Job): JobStatusDto {
  return {
    id: job.id,
    type: job.type,
    status: job.status,
    queue: job.queue,
    attempts: job.attempts,
    createdAt: job.createdAt.toISOString(),
    startedAt: job.startedAt ? job.startedAt.toISOString() : null,
    finishedAt: job.finishedAt ? job.finishedAt.toISOString() : null,
    result: (job.result as Record<string, unknown> | null) ?? null,
    error: job.error,
  };
}
