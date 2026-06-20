import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UploadResumeSchema } from '@applypilot/shared-types';
import type { Queue } from 'bullmq';
import { ResumesService } from './resumes.service';
import type { ParseResumeJobData } from './parse/parse-resume.processor';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { StorageService } from '../../infra/storage/storage.service';
import { AppConfigService } from '../../shared/config/config.service';
import { JobService } from '../jobs/job.service';

const config = { maxUploadSizeBytes: 1000 } as unknown as AppConfigService;

const storage = {
  createPresignedUpload: jest.fn().mockResolvedValue({
    url: 'http://localhost:9000/applypilot/resumes/u1/r1/original.pdf?sig',
    method: 'PUT',
    headers: { 'content-type': 'application/pdf' },
    expiresAt: new Date(Date.now() + 900_000),
  }),
} as unknown as StorageService;

const validUpload = { filename: 'resume.pdf', contentType: 'application/pdf' as const, size: 500 };

function makeService(parts: {
  prisma?: unknown;
  jobs?: unknown;
  queue?: { add: jest.Mock };
}): ResumesService {
  return new ResumesService(
    (parts.prisma ?? {}) as unknown as PrismaService,
    storage,
    config,
    (parts.jobs ?? {}) as unknown as JobService,
    (parts.queue ?? { add: jest.fn() }) as unknown as Queue<ParseResumeJobData>,
  );
}

describe('ResumesService — archive', () => {
  it('soft-deletes an owned, non-archived resume (sets deletedAt)', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const service = makeService({ prisma: { resume: { updateMany } } });
    await service.archive('user-1', 'r1');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'r1', userId: 'user-1', deletedAt: null }),
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    );
  });

  it('throws 404 when the resume is not owned or already archived', async () => {
    const service = makeService({
      prisma: { resume: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) } },
    });
    await expect(service.archive('user-1', 'x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ResumesService — upload', () => {
  it('creates a Resume row and returns presigned PUT info', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }: { data: { id: string; status: string } }) =>
        Promise.resolve({ id: data.id, status: data.status }),
      );
    const service = makeService({ prisma: { resume: { create } } });

    const result = await service.registerUpload('u1', validUpload);

    expect(result.status).toBe('UPLOAD_PENDING');
    expect(result.upload.method).toBe('PUT');
  });

  it('uses a stable storage key derived from ids, not the raw filename', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }: { data: { id: string; status: string } }) =>
        Promise.resolve({ id: data.id, status: data.status }),
      );
    const service = makeService({ prisma: { resume: { create } } });

    await service.registerUpload('u1', { ...validUpload, filename: 'My CV (final).pdf' });

    const created = create.mock.calls[0]?.[0]?.data as { storageKey: string };
    expect(created.storageKey).toMatch(/^resumes\/u1\/[0-9a-f-]+\/original\.pdf$/);
    expect(created.storageKey).not.toContain('My CV');
  });

  it('rejects an oversized file with 400', async () => {
    const service = makeService({ prisma: { resume: { create: jest.fn() } } });
    await expect(
      service.registerUpload('u1', { ...validUpload, size: 5000 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists only the current user resumes', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = makeService({ prisma: { resume: { findMany } } });
    await service.list('u1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', deletedAt: null } }),
    );
  });

  it('returns 404 for a non-owned (or missing) resume', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const service = makeService({ prisma: { resume: { findFirst } } });
    await expect(service.get('u1', 'r-other')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects invalid content types via the zod schema', () => {
    expect(
      UploadResumeSchema.safeParse({ filename: 'x.txt', contentType: 'text/plain', size: 10 })
        .success,
    ).toBe(false);
  });
});

describe('ResumesService — parse', () => {
  it('rejects parsing a non-owned resume', async () => {
    const service = makeService({
      prisma: { resume: { findFirst: jest.fn().mockResolvedValue(null) } },
    });
    await expect(service.requestParse('u1', 'r1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a Job, enqueues, and sets Resume.status = PARSING', async () => {
    const update = jest.fn().mockResolvedValue({});
    const prisma = {
      resume: {
        findFirst: jest.fn().mockResolvedValue({ id: 'r1', userId: 'u1', status: 'UPLOADED' }),
        update,
      },
    };
    const jobs = {
      findActiveParse: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'job1', status: 'QUEUED' }),
    };
    const queue = { add: jest.fn().mockResolvedValue({}) };
    const service = makeService({ prisma, jobs, queue });

    const result = await service.requestParse('u1', 'r1');

    expect(result.statusCode).toBe(202);
    expect(result.body).toMatchObject({ jobId: 'job1', jobType: 'PARSE_RESUME' });
    expect(jobs.create).toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalledWith(
      'parse',
      { jobId: 'job1', resumeId: 'r1' },
      expect.objectContaining({ jobId: 'job1' }),
    );
    expect(update).toHaveBeenCalledWith({ where: { id: 'r1' }, data: { status: 'PARSING' } });
  });

  it('is idempotent while a parse job is queued/active (returns existing job)', async () => {
    const jobs = {
      findActiveParse: jest.fn().mockResolvedValue({ id: 'job1', status: 'ACTIVE' }),
      create: jest.fn(),
    };
    const prisma = {
      resume: {
        findFirst: jest.fn().mockResolvedValue({ id: 'r1', userId: 'u1', status: 'PARSING' }),
      },
    };
    const service = makeService({ prisma, jobs });

    const result = await service.requestParse('u1', 'r1');

    expect(result.statusCode).toBe(202);
    expect(result.body).toMatchObject({ jobId: 'job1' });
    expect(jobs.create).not.toHaveBeenCalled();
  });

  it('returns 200 parse status when the resume is already PARSED', async () => {
    const jobs = { findLatestParse: jest.fn().mockResolvedValue({ id: 'jobX' }) };
    const prisma = {
      resume: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'r1',
          userId: 'u1',
          status: 'PARSED',
          parsedContent: {
            schemaVersion: 1,
            source: 'stub',
            facts: [{ factType: 'METADATA', value: {} }],
          },
        }),
      },
    };
    const service = makeService({ prisma, jobs });

    const result = await service.requestParse('u1', 'r1');

    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({ status: 'PARSED', jobId: 'jobX', factsCount: 1 });
  });
});
