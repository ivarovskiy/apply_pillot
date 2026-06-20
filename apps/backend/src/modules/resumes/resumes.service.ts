import { randomUUID } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  JobAccepted,
  ParsedResumeContent,
  ResumeDto,
  ResumeParseStatusDto,
  UploadResumeDto,
  UploadResumeResponseDto,
} from '@applypilot/shared-types';
import type { JobStatus, Resume } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QUEUE_RESUME_PARSE } from '../../infra/queue/queue.module';
import { StorageService } from '../../infra/storage/storage.service';
import { AppConfigService } from '../../shared/config/config.service';
import { JobService } from '../jobs/job.service';
import type { ParseResumeJobData } from './parse/parse-resume.processor';

const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export type ParseRequestResult =
  | { statusCode: 200; body: ResumeParseStatusDto }
  | { statusCode: 202; body: JobAccepted };

@Injectable()
export class ResumesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly config: AppConfigService,
    private readonly jobs: JobService,
    @InjectQueue(QUEUE_RESUME_PARSE) private readonly queue: Queue<ParseResumeJobData>,
  ) {}

  async registerUpload(userId: string, dto: UploadResumeDto): Promise<UploadResumeResponseDto> {
    if (dto.size > this.config.maxUploadSizeBytes) {
      throw new BadRequestException(
        `File exceeds the maximum upload size of ${this.config.maxUploadSizeBytes} bytes`,
      );
    }

    const id = randomUUID();
    const extension = EXTENSION_BY_CONTENT_TYPE[dto.contentType] ?? 'bin';
    const storageKey = `resumes/${userId}/${id}/original.${extension}`;

    const resume = await this.prisma.resume.create({
      data: {
        id,
        userId,
        originalName: dto.filename,
        contentType: dto.contentType,
        sizeBytes: dto.size,
        contentHash: dto.contentHash ?? null,
        storageKey,
        status: 'UPLOAD_PENDING',
      },
    });

    const upload = await this.storage.createPresignedUpload(storageKey, dto.contentType);

    return {
      resumeId: resume.id,
      status: resume.status,
      upload: {
        url: upload.url,
        method: upload.method,
        headers: upload.headers,
        expiresAt: upload.expiresAt.toISOString(),
      },
    };
  }

  async list(userId: string): Promise<ResumeDto[]> {
    const resumes = await this.prisma.resume.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return resumes.map(toResumeDto);
  }

  /**
   * Archive (soft-delete) a resume. Match/document/application history that
   * references it is preserved; it is only hidden from the active list/selectors.
   */
  async archive(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.resume.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Resume not found');
  }

  async get(userId: string, id: string): Promise<ResumeDto> {
    const resume = await this.requireOwned(userId, id);
    return toResumeDto(resume);
  }

  async requestParse(userId: string, resumeId: string): Promise<ParseRequestResult> {
    const resume = await this.requireOwned(userId, resumeId);

    // Already parsed → idempotent 200 with the current parse status.
    if (resume.status === 'PARSED') {
      return { statusCode: 200, body: await this.buildParseStatus(resume) };
    }

    // A parse is already in flight → return the existing job.
    const active = await this.jobs.findActiveParse(resumeId);
    if (active) {
      return { statusCode: 202, body: jobAccepted(active.id, active.status, resumeId) };
    }

    const job = await this.jobs.create({
      userId,
      type: 'PARSE_RESUME',
      queue: QUEUE_RESUME_PARSE,
      payload: { resumeId },
    });
    await this.queue.add(
      'parse',
      { jobId: job.id, resumeId },
      { jobId: job.id, removeOnComplete: true, removeOnFail: true },
    );
    await this.prisma.resume.update({ where: { id: resumeId }, data: { status: 'PARSING' } });

    return { statusCode: 202, body: jobAccepted(job.id, 'QUEUED', resumeId) };
  }

  async getParseStatus(userId: string, resumeId: string): Promise<ResumeParseStatusDto> {
    const resume = await this.requireOwned(userId, resumeId);
    return this.buildParseStatus(resume);
  }

  private async buildParseStatus(resume: Resume): Promise<ResumeParseStatusDto> {
    const latest = await this.jobs.findLatestParse(resume.id);
    const parsed = resume.parsedContent as ParsedResumeContent | null;
    return {
      resumeId: resume.id,
      status: resume.status,
      jobId: latest?.id ?? null,
      factsCount: parsed ? parsed.facts.length : null,
    };
  }

  private async requireOwned(userId: string, id: string): Promise<Resume> {
    const resume = await this.prisma.resume.findFirst({ where: { id, userId, deletedAt: null } });
    if (!resume) throw new NotFoundException('Resume not found');
    return resume;
  }
}

function jobAccepted(jobId: string, status: JobStatus, resumeId: string): JobAccepted {
  return { jobId, jobType: 'PARSE_RESUME', status, resource: { type: 'Resume', id: resumeId } };
}

function toResumeDto(resume: Resume): ResumeDto {
  return {
    id: resume.id,
    originalName: resume.originalName,
    contentType: resume.contentType,
    sizeBytes: resume.sizeBytes,
    contentHash: resume.contentHash,
    status: resume.status,
    parsedContent: (resume.parsedContent as ParsedResumeContent | null) ?? null,
    createdAt: resume.createdAt.toISOString(),
  };
}
