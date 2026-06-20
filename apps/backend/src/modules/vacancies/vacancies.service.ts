import { createHash } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type {
  ImportVacancyDto,
  JobAccepted,
  VacancyDto,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import { type JobStatus, type Prisma, type UserVacancy, type Vacancy } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { QUEUE_VACANCY_EXTRACT } from '../../infra/queue/queue.module';
import { JobService } from '../jobs/job.service';
import type { ExtractRequirementsJobData } from './extract/extract-requirements.processor';

export type ExtractRequestResult =
  | { statusCode: 200; body: VacancyDto }
  | { statusCode: 202; body: JobAccepted };

/** Collapse whitespace + lowercase so trivially-different pastes dedupe. */
export function canonicalizePasteText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Canonical URL: scheme+host+path (no trailing slash/fragment), lowercased. */
export function canonicalizeUrl(url: string): string {
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.protocol}//${parsed.host}${path}${parsed.search}`.toLowerCase();
}

export function hashSource(prefix: string, value: string): string {
  return `sha256:${createHash('sha256').update(`${prefix}:${value}`, 'utf8').digest('hex')}`;
}

function inferTitleFromPaste(raw: string): string | null {
  const firstLine = raw
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return firstLine ? firstLine.slice(0, 200) : null;
}

interface PreparedVacancy {
  sourceHash: string;
  create: Prisma.VacancyCreateInput;
}

@Injectable()
export class VacanciesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobService,
    @InjectQueue(QUEUE_VACANCY_EXTRACT) private readonly queue: Queue<ExtractRequirementsJobData>,
  ) {}

  async import(userId: string, dto: ImportVacancyDto): Promise<VacancyDto> {
    const prepared =
      dto.sourceType === 'PASTE' ? this.preparePaste(dto.raw) : this.prepareUrl(dto.url);

    // Reuse the canonical Vacancy if the source hash already exists.
    const vacancy = await this.prisma.vacancy.upsert({
      where: { sourceHash: prepared.sourceHash },
      create: prepared.create,
      update: {},
    });

    // Reuse (or create) this user's private membership of that canonical row.
    const membership = await this.prisma.userVacancy.upsert({
      where: { userId_vacancyId: { userId, vacancyId: vacancy.id } },
      create: { userId, vacancyId: vacancy.id, state: 'SAVED' },
      update: {},
    });

    return toVacancyDto(vacancy, membership);
  }

  async list(userId: string): Promise<VacancyDto[]> {
    const memberships = await this.prisma.userVacancy.findMany({
      where: { userId, state: { not: 'ARCHIVED' } },
      include: { vacancy: true },
      orderBy: { createdAt: 'desc' },
    });
    return memberships.map((membership) => toVacancyDto(membership.vacancy, membership));
  }

  /**
   * Archive a vacancy for this user (per-user state → ARCHIVED). The canonical,
   * possibly-shared Vacancy record and any match/document/application references
   * are untouched; the vacancy is just hidden from the user's active workspace.
   */
  async archive(userId: string, vacancyId: string): Promise<void> {
    const { count } = await this.prisma.userVacancy.updateMany({
      where: { userId, vacancyId, state: { not: 'ARCHIVED' } },
      data: { state: 'ARCHIVED' },
    });
    if (count === 0) throw new NotFoundException('Vacancy not found');
  }

  async get(userId: string, vacancyId: string): Promise<VacancyDto> {
    const membership = await this.requireMembership(userId, vacancyId);
    return toVacancyDto(membership.vacancy, membership);
  }

  async requestExtraction(userId: string, vacancyId: string): Promise<ExtractRequestResult> {
    const membership = await this.requireMembership(userId, vacancyId);
    const vacancy = membership.vacancy;

    // Already extracted → idempotent 200 with the current vacancy view.
    if (vacancy.normalized) {
      return { statusCode: 200, body: toVacancyDto(vacancy, membership) };
    }

    if (vacancy.descriptionText.trim().length === 0) {
      throw new UnprocessableEntityException({
        code: 'VACANCY_DESCRIPTION_EMPTY',
        message: 'Vacancy has no description text to extract requirements from',
      });
    }

    const active = await this.jobs.findActiveExtract(vacancyId);
    if (active) {
      return { statusCode: 202, body: jobAccepted(active.id, active.status, vacancyId) };
    }

    const job = await this.jobs.create({
      userId,
      type: 'EXTRACT_REQUIREMENTS',
      queue: QUEUE_VACANCY_EXTRACT,
      payload: { vacancyId },
    });
    await this.queue.add(
      'extract',
      { jobId: job.id, vacancyId },
      { jobId: job.id, removeOnComplete: true, removeOnFail: true },
    );

    return { statusCode: 202, body: jobAccepted(job.id, 'QUEUED', vacancyId) };
  }

  private async requireMembership(
    userId: string,
    vacancyId: string,
  ): Promise<UserVacancy & { vacancy: Vacancy }> {
    const membership = await this.prisma.userVacancy.findUnique({
      where: { userId_vacancyId: { userId, vacancyId } },
      include: { vacancy: true },
    });
    if (!membership) throw new NotFoundException('Vacancy not found');
    return membership;
  }

  private preparePaste(raw: string): PreparedVacancy {
    const sourceHash = hashSource('paste', canonicalizePasteText(raw));
    return {
      sourceHash,
      create: {
        sourceType: 'PASTE',
        sourceHash,
        descriptionText: raw.trim(),
        title: inferTitleFromPaste(raw),
        url: null,
      },
    };
  }

  private prepareUrl(url: string): PreparedVacancy {
    const sourceHash = hashSource('url', canonicalizeUrl(url));
    return {
      sourceHash,
      create: {
        sourceType: 'URL',
        sourceHash,
        // Remote page fetching is deferred — metadata only for now.
        descriptionText: '',
        url,
        title: null,
      },
    };
  }
}

function jobAccepted(jobId: string, status: JobStatus, vacancyId: string): JobAccepted {
  return {
    jobId,
    jobType: 'EXTRACT_REQUIREMENTS',
    status,
    resource: { type: 'Vacancy', id: vacancyId },
  };
}

function toVacancyDto(vacancy: Vacancy, membership: UserVacancy): VacancyDto {
  const normalized = (vacancy.normalized as VacancyNormalizedV1 | null) ?? null;
  return {
    id: vacancy.id,
    title: vacancy.title,
    company: vacancy.company,
    location: vacancy.location,
    url: vacancy.url,
    sourceType: vacancy.sourceType,
    requirementsCount: normalized?.requirements?.length ?? 0,
    normalized,
    userState: membership.state,
    createdAt: vacancy.createdAt.toISOString(),
  };
}
