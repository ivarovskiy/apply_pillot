import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { VacancyNormalizedV1 } from '@applypilot/shared-types';
import type { Queue } from 'bullmq';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { JobService } from '../jobs/job.service';
import { MatchingService } from './matching.service';
import type { AnalyzeMatchJobData } from './analyze/analyze-match.processor';

const normalized: VacancyNormalizedV1 = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Engineer',
  company: null,
  location: null,
  requirements: [
    {
      id: 'r1',
      type: 'SKILL',
      text: 'TypeScript',
      mustHave: true,
      weight: 0.8,
      keywords: ['typescript'],
    },
  ],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};

const parsedContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: null, email: null, phone: null, location: null, links: [] },
  summary: null,
  skills: [],
  experience: [],
  education: [],
  certifications: [],
  facts: [{ id: 'f1', type: 'TEXT', text: 'TypeScript', confidence: 1, source: 'stub' }],
};

const dto = { vacancyId: 'vac-1', resumeId: 'res-1' };

interface Mocks {
  resume: unknown;
  membership: unknown;
  existingMatch?: unknown;
  activeJob?: unknown;
}

function build(mocks: Mocks): {
  service: MatchingService;
  create: jest.Mock;
  add: jest.Mock;
} {
  const create = jest.fn().mockResolvedValue({ id: 'job-1', status: 'QUEUED' });
  const add = jest.fn().mockResolvedValue(undefined);
  const prisma = {
    resume: { findFirst: jest.fn().mockResolvedValue(mocks.resume) },
    userVacancy: { findUnique: jest.fn().mockResolvedValue(mocks.membership) },
    matchResult: { findUnique: jest.fn().mockResolvedValue(mocks.existingMatch ?? null) },
  } as unknown as PrismaService;
  const jobs = {
    findActiveAnalyze: jest.fn().mockResolvedValue(mocks.activeJob ?? null),
    create,
  } as unknown as JobService;
  const queue = { add } as unknown as Queue<AnalyzeMatchJobData>;
  return { service: new MatchingService(prisma, jobs, queue), create, add };
}

const parsedResume = { id: 'res-1', status: 'PARSED', parsedContent, deletedAt: null };
const normalizedMembership = { vacancy: { id: 'vac-1', normalized } };

describe('MatchingService.archive', () => {
  function withUpdateMany(count: number): { service: MatchingService; updateMany: jest.Mock } {
    const updateMany = jest.fn().mockResolvedValue({ count });
    const prisma = { matchResult: { updateMany } } as unknown as PrismaService;
    const service = new MatchingService(
      prisma,
      {} as unknown as JobService,
      { add: jest.fn() } as unknown as Queue<AnalyzeMatchJobData>,
    );
    return { service, updateMany };
  }

  it('soft-deletes an owned, non-archived match (sets deletedAt)', async () => {
    const { service, updateMany } = withUpdateMany(1);
    await service.archive('user-1', 'match-1');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'match-1', userId: 'user-1', deletedAt: null }),
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    );
  });

  it('returns 404 when the match is not owned or already archived', async () => {
    const { service } = withUpdateMany(0);
    await expect(service.archive('user-1', 'x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('MatchingService.list', () => {
  it('excludes archived matches (filters deletedAt: null)', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { matchResult: { findMany } } as unknown as PrismaService;
    const service = new MatchingService(
      prisma,
      {} as unknown as JobService,
      { add: jest.fn() } as unknown as Queue<AnalyzeMatchJobData>,
    );
    await service.list('user-1', {});
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'user-1', deletedAt: null }),
      }),
    );
  });
});

describe('MatchingService.analyze', () => {
  it('rejects a non-owned resume with 404', async () => {
    const { service } = build({ resume: null, membership: normalizedMembership });
    await expect(service.analyze('user-1', dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a non-member vacancy with 404', async () => {
    const { service } = build({ resume: parsedResume, membership: null });
    await expect(service.analyze('user-1', dto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an unparsed resume with 422', async () => {
    const { service } = build({
      resume: { id: 'res-1', status: 'UPLOADED', parsedContent: null, deletedAt: null },
      membership: normalizedMembership,
    });
    await expect(service.analyze('user-1', dto)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('rejects an unnormalized vacancy with 422', async () => {
    const { service } = build({
      resume: parsedResume,
      membership: { vacancy: { id: 'vac-1', normalized: null } },
    });
    await expect(service.analyze('user-1', dto)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('rejects a normalized vacancy with no requirements with 422', async () => {
    const { service } = build({
      resume: parsedResume,
      membership: { vacancy: { id: 'vac-1', normalized: { ...normalized, requirements: [] } } },
    });
    await expect(service.analyze('user-1', dto)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('returns the existing MatchResult (200) without enqueuing when one exists', async () => {
    const existingMatch = {
      id: 'match-1',
      vacancyId: 'vac-1',
      resumeId: 'res-1',
      score: 42,
      scoringVersion: 'scoring@v1',
      inputHash: 'sha256:abc',
      analysis: { schemaVersion: 1 },
      isDegraded: false,
      degradedReason: null,
      embeddingModel: 'none',
      createdAt: new Date(),
    };
    const { service, create, add } = build({
      resume: parsedResume,
      membership: normalizedMembership,
      existingMatch,
    });
    const result = await service.analyze('user-1', dto);
    expect(result.statusCode).toBe(200);
    expect((result.body as { id: string }).id).toBe('match-1');
    expect(create).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });

  it('enqueues a new ANALYZE_MATCH job (202) when nothing matches yet', async () => {
    const { service, create, add } = build({
      resume: parsedResume,
      membership: normalizedMembership,
    });
    const result = await service.analyze('user-1', dto);
    expect(result.statusCode).toBe(202);
    expect((result.body as { jobType: string }).jobType).toBe('ANALYZE_MATCH');
    expect(create).toHaveBeenCalled();
    expect(add).toHaveBeenCalled();
  });

  it('returns the in-flight job (202) instead of enqueuing a duplicate', async () => {
    const { service, create, add } = build({
      resume: parsedResume,
      membership: normalizedMembership,
      activeJob: { id: 'job-existing', status: 'ACTIVE' },
    });
    const result = await service.analyze('user-1', dto);
    expect(result.statusCode).toBe(202);
    expect((result.body as { jobId: string }).jobId).toBe('job-existing');
    expect(create).not.toHaveBeenCalled();
    expect(add).not.toHaveBeenCalled();
  });
});
