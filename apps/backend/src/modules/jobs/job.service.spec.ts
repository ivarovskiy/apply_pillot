import { NotFoundException } from '@nestjs/common';
import { JobService } from './job.service';
import { PrismaService } from '../../infra/prisma/prisma.service';

describe('JobService', () => {
  it('returns 404 for a non-owned (or missing) job', async () => {
    const prisma = {
      job: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new JobService(prisma);

    await expect(service.getForUser('u1', 'job-other')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a job row to a JobStatusDto scoped by userId', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'job1',
      type: 'PARSE_RESUME',
      status: 'COMPLETED',
      queue: 'resume-parse',
      attempts: 1,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      startedAt: new Date('2026-01-01T00:00:01.000Z'),
      finishedAt: new Date('2026-01-01T00:00:02.000Z'),
      result: { factsCount: 1 },
      error: null,
    });
    const prisma = { job: { findFirst } } as unknown as PrismaService;
    const service = new JobService(prisma);

    const dto = await service.getForUser('u1', 'job1');

    expect(findFirst).toHaveBeenCalledWith({ where: { id: 'job1', userId: 'u1' } });
    expect(dto).toMatchObject({ id: 'job1', status: 'COMPLETED', result: { factsCount: 1 } });
  });

  it('creates a QUEUED job', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'job1' });
    const prisma = { job: { create } } as unknown as PrismaService;
    const service = new JobService(prisma);

    await service.create({
      userId: 'u1',
      type: 'PARSE_RESUME',
      queue: 'resume-parse',
      payload: { resumeId: 'r1' },
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'QUEUED', type: 'PARSE_RESUME' }),
      }),
    );
  });
});
