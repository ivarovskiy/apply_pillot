import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type {
  AnalyzeMatchDto,
  JobAccepted,
  MatchAnalysisV1,
  MatchResultDto,
  ParsedResumeContent,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import type { JobStatus, MatchResult } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QUEUE_MATCH_ANALYZE } from '../../infra/queue/queue.module';
import { JobService } from '../jobs/job.service';
import { computeMatchInputHash } from './engine/match-input';
import type { AnalyzeMatchJobData } from './analyze/analyze-match.processor';

export type AnalyzeRequestResult =
  | { statusCode: 200; body: MatchResultDto }
  | { statusCode: 202; body: JobAccepted };

export interface MatchListFilters {
  vacancyId?: string;
  resumeId?: string;
  minScore?: number;
}

@Injectable()
export class MatchingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobService,
    @InjectQueue(QUEUE_MATCH_ANALYZE) private readonly queue: Queue<AnalyzeMatchJobData>,
  ) {}

  async analyze(userId: string, dto: AnalyzeMatchDto): Promise<AnalyzeRequestResult> {
    const resume = await this.prisma.resume.findFirst({
      where: { id: dto.resumeId, userId, deletedAt: null },
    });
    if (!resume) throw new NotFoundException('Resume not found');

    const membership = await this.prisma.userVacancy.findUnique({
      where: { userId_vacancyId: { userId, vacancyId: dto.vacancyId } },
      include: { vacancy: true },
    });
    if (!membership) throw new NotFoundException('Vacancy not found');
    const vacancy = membership.vacancy;

    if (resume.status !== 'PARSED' || !resume.parsedContent) {
      throw new UnprocessableEntityException({
        code: 'RESUME_NOT_PARSED',
        message: 'Resume must be parsed before it can be matched',
      });
    }
    if (!vacancy.normalized) {
      throw new UnprocessableEntityException({
        code: 'VACANCY_NOT_NORMALIZED',
        message: 'Vacancy requirements must be extracted before matching',
      });
    }
    const normalized = vacancy.normalized as unknown as VacancyNormalizedV1;
    if (!Array.isArray(normalized.requirements) || normalized.requirements.length === 0) {
      throw new UnprocessableEntityException({
        code: 'VACANCY_NO_REQUIREMENTS',
        message: 'Vacancy has no requirements to match against',
      });
    }

    const inputHash = computeMatchInputHash({
      userId,
      resumeId: resume.id,
      parsedContent: resume.parsedContent as unknown as ParsedResumeContent,
      vacancyId: vacancy.id,
      normalized,
    });

    // Idempotent: an identical input was already analyzed → return the existing
    // result. If it had been archived, re-analysing restores it (un-archives).
    const existing = await this.prisma.matchResult.findUnique({ where: { inputHash } });
    if (existing) {
      const result = existing.deletedAt
        ? await this.prisma.matchResult.update({
            where: { id: existing.id },
            data: { deletedAt: null },
          })
        : existing;
      return { statusCode: 200, body: toMatchResultDto(result) };
    }

    // A job for the same input is already in flight → return it instead of duplicating.
    const active = await this.jobs.findActiveAnalyze(inputHash);
    if (active) {
      return { statusCode: 202, body: jobAccepted(active.id, active.status, vacancy.id) };
    }

    const job = await this.jobs.create({
      userId,
      type: 'ANALYZE_MATCH',
      queue: QUEUE_MATCH_ANALYZE,
      payload: { inputHash, userId, resumeId: resume.id, vacancyId: vacancy.id },
    });
    await this.queue.add(
      'analyze',
      { jobId: job.id, userId, resumeId: resume.id, vacancyId: vacancy.id, inputHash },
      { jobId: job.id, removeOnComplete: true, removeOnFail: true },
    );

    return { statusCode: 202, body: jobAccepted(job.id, 'QUEUED', vacancy.id) };
  }

  async list(userId: string, filters: MatchListFilters): Promise<MatchResultDto[]> {
    const matches = await this.prisma.matchResult.findMany({
      where: {
        userId,
        deletedAt: null,
        ...(filters.vacancyId ? { vacancyId: filters.vacancyId } : {}),
        ...(filters.resumeId ? { resumeId: filters.resumeId } : {}),
        ...(filters.minScore !== undefined ? { score: { gte: filters.minScore } } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return matches.map(toMatchResultDto);
  }

  async get(userId: string, id: string): Promise<MatchResultDto> {
    const match = await this.prisma.matchResult.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!match) throw new NotFoundException('Match not found');
    return toMatchResultDto(match);
  }

  async latestForVacancy(userId: string, vacancyId: string): Promise<MatchResultDto> {
    const membership = await this.prisma.userVacancy.findUnique({
      where: { userId_vacancyId: { userId, vacancyId } },
    });
    if (!membership) throw new NotFoundException('Vacancy not found');

    const match = await this.prisma.matchResult.findFirst({
      where: { userId, vacancyId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    if (!match) throw new NotFoundException('Match not found');
    return toMatchResultDto(match);
  }

  /**
   * Archive (soft-delete) a match result. Generated documents that reference it
   * keep their `matchResultId` (the row is preserved), so document/application
   * history stays coherent; the match is only hidden from active lists/selectors.
   * Re-running the identical analysis restores it.
   */
  async archive(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.matchResult.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Match not found');
  }
}

function jobAccepted(jobId: string, status: JobStatus, vacancyId: string): JobAccepted {
  return {
    jobId,
    jobType: 'ANALYZE_MATCH',
    status,
    resource: { type: 'Vacancy', id: vacancyId },
  };
}

function toMatchResultDto(match: MatchResult): MatchResultDto {
  return {
    id: match.id,
    vacancyId: match.vacancyId,
    resumeId: match.resumeId,
    score: match.score,
    scoringVersion: match.scoringVersion,
    embeddingModel: match.embeddingModel,
    isDegraded: match.isDegraded,
    degradedReason: match.degradedReason,
    analysis: match.analysis as unknown as MatchAnalysisV1,
    createdAt: match.createdAt.toISOString(),
  };
}
