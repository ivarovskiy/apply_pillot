import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { ImportVacancySchema } from '@applypilot/shared-types';
import type { Queue } from 'bullmq';
import {
  VacanciesService,
  canonicalizePasteText,
  canonicalizeUrl,
  hashSource,
} from './vacancies.service';
import type { ExtractRequirementsJobData } from './extract/extract-requirements.processor';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { JobService } from '../jobs/job.service';

interface VacancyMock {
  vacancy: { upsert: jest.Mock; update: jest.Mock };
  userVacancy: { upsert: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock };
}

function makeService(parts: { jobs?: unknown; queue?: { add: jest.Mock } } = {}): {
  service: VacanciesService;
  mock: VacancyMock;
  queue: { add: jest.Mock };
} {
  const mock: VacancyMock = {
    vacancy: {
      upsert: jest.fn().mockResolvedValue({ id: 'v1', sourceType: 'PASTE', createdAt: new Date() }),
      update: jest.fn().mockResolvedValue({}),
    },
    userVacancy: {
      upsert: jest.fn().mockResolvedValue({ state: 'SAVED' }),
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
    },
  };
  const queue = parts.queue ?? { add: jest.fn().mockResolvedValue({}) };
  const service = new VacanciesService(
    mock as unknown as PrismaService,
    (parts.jobs ?? {}) as unknown as JobService,
    queue as unknown as Queue<ExtractRequirementsJobData>,
  );
  return { service, mock, queue };
}

function membership(vacancy: Record<string, unknown>) {
  return {
    id: 'm1',
    userId: 'u1',
    vacancyId: 'v1',
    state: 'SAVED',
    createdAt: new Date(),
    vacancy: {
      id: 'v1',
      sourceType: 'PASTE',
      title: null,
      company: null,
      location: null,
      url: null,
      createdAt: new Date(),
      normalized: null,
      ...vacancy,
    },
  };
}

describe('VacanciesService — archive', () => {
  function withUpdateMany(count: number): {
    service: VacanciesService;
    updateMany: jest.Mock;
  } {
    const updateMany = jest.fn().mockResolvedValue({ count });
    const prisma = { userVacancy: { updateMany } } as unknown as PrismaService;
    const service = new VacanciesService(
      prisma,
      {} as unknown as JobService,
      { add: jest.fn() } as unknown as Queue<ExtractRequirementsJobData>,
    );
    return { service, updateMany };
  }

  it('archives the user membership (state → ARCHIVED); canonical vacancy untouched', async () => {
    const { service, updateMany } = withUpdateMany(1);
    await service.archive('user-1', 'v1');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          vacancyId: 'v1',
          state: { not: 'ARCHIVED' },
        }),
        data: { state: 'ARCHIVED' },
      }),
    );
  });

  it('throws 404 when the user is not a member or it is already archived', async () => {
    const { service } = withUpdateMany(0);
    await expect(service.archive('user-1', 'x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('source hashing', () => {
  it('is deterministic and whitespace-insensitive for pastes', () => {
    expect(canonicalizePasteText('Hello   World\n\n')).toBe('hello world');
    expect(hashSource('paste', canonicalizePasteText('A  B'))).toBe(
      hashSource('paste', canonicalizePasteText('a b')),
    );
  });

  it('canonicalizes URLs (host/path, drops trailing slash + fragment)', () => {
    expect(canonicalizeUrl('https://Example.com/job/123/#apply')).toBe(
      'https://example.com/job/123',
    );
  });
});

describe('VacanciesService — import', () => {
  const paste = { sourceType: 'PASTE' as const, raw: 'Senior Fullstack Developer at Acme Corp' };

  it('imports a paste: upserts canonical Vacancy by sourceHash and a UserVacancy', async () => {
    const { service, mock } = makeService();
    const result = await service.import('u1', ImportVacancySchema.parse(paste));

    expect(mock.vacancy.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { sourceHash: expect.stringMatching(/^sha256:/) } }),
    );
    expect(mock.userVacancy.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_vacancyId: { userId: 'u1', vacancyId: 'v1' } },
        create: { userId: 'u1', vacancyId: 'v1', state: 'SAVED' },
      }),
    );
    expect(result).toMatchObject({ id: 'v1', userState: 'SAVED', requirementsCount: 0 });
  });

  it('shares the canonical Vacancy across users but creates separate memberships', async () => {
    const { service, mock } = makeService();
    await service.import('u1', ImportVacancySchema.parse(paste));
    await service.import('u2', ImportVacancySchema.parse(paste));

    expect(mock.vacancy.upsert.mock.calls[0]?.[0]?.where?.sourceHash).toBe(
      mock.vacancy.upsert.mock.calls[1]?.[0]?.where?.sourceHash,
    );
    expect(mock.userVacancy.upsert.mock.calls[0]?.[0]?.create?.userId).toBe('u1');
    expect(mock.userVacancy.upsert.mock.calls[1]?.[0]?.create?.userId).toBe('u2');
  });

  it('imports a URL as metadata-only', async () => {
    const { service, mock } = makeService();
    await service.import(
      'u1',
      ImportVacancySchema.parse({ sourceType: 'URL', url: 'https://x.co/j/1' }),
    );
    expect(mock.vacancy.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ sourceType: 'URL', descriptionText: '' }),
      }),
    );
  });

  it('lists only the current user vacancies, excluding archived ones', async () => {
    const { service, mock } = makeService();
    await service.list('u1');
    expect(mock.userVacancy.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', state: { not: 'ARCHIVED' } } }),
    );
  });

  it('returns 404 when the user has no membership', async () => {
    const { service } = makeService();
    await expect(service.get('u1', 'v-other')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('VacanciesService — extraction', () => {
  it('rejects extracting a vacancy the user is not a member of (404)', async () => {
    const { service } = makeService();
    await expect(service.requestExtraction('u1', 'v1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects extraction when the description is empty (422)', async () => {
    const { service, mock } = makeService();
    mock.userVacancy.findUnique.mockResolvedValue(membership({ descriptionText: '   ' }));
    await expect(service.requestExtraction('u1', 'v1')).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
  });

  it('creates a Job and enqueues EXTRACT_REQUIREMENTS', async () => {
    const jobs = {
      findActiveExtract: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'job1', status: 'QUEUED' }),
    };
    const { service, mock, queue } = makeService({ jobs });
    mock.userVacancy.findUnique.mockResolvedValue(
      membership({ descriptionText: 'Requirements:\n- Node.js' }),
    );

    const result = await service.requestExtraction('u1', 'v1');

    expect(result.statusCode).toBe(202);
    expect(result.body).toMatchObject({ jobId: 'job1', jobType: 'EXTRACT_REQUIREMENTS' });
    expect(jobs.create).toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalledWith(
      'extract',
      { jobId: 'job1', vacancyId: 'v1' },
      expect.objectContaining({ jobId: 'job1' }),
    );
  });

  it('is idempotent while an extraction job is queued/active', async () => {
    const jobs = {
      findActiveExtract: jest.fn().mockResolvedValue({ id: 'job1', status: 'ACTIVE' }),
      create: jest.fn(),
    };
    const { service, mock } = makeService({ jobs });
    mock.userVacancy.findUnique.mockResolvedValue(
      membership({ descriptionText: 'Requirements:\n- Node.js' }),
    );

    const result = await service.requestExtraction('u1', 'v1');

    expect(result.statusCode).toBe(202);
    expect(result.body).toMatchObject({ jobId: 'job1' });
    expect(jobs.create).not.toHaveBeenCalled();
  });

  it('returns 200 when the vacancy is already normalized', async () => {
    const { service, mock } = makeService();
    mock.userVacancy.findUnique.mockResolvedValue(
      membership({
        descriptionText: 'x',
        normalized: { requirements: [{ id: 'r1' }, { id: 'r2' }] },
      }),
    );

    const result = await service.requestExtraction('u1', 'v1');

    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({ id: 'v1', requirementsCount: 2 });
  });
});
