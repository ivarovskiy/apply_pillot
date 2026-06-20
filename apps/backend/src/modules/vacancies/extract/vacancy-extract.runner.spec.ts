import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import type { Vacancy } from '@prisma/client';
import { VacancyExtractRunner } from './vacancy-extract.runner';
import { VacancyRequirementExtractorStub } from './vacancy-requirement-extractor.stub';
import type { VacancyRequirementProvider } from './vacancy-requirement.provider';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { JobService } from '../../jobs/job.service';

const vacancyRow = {
  id: 'v1',
  title: 'Senior Backend Engineer',
  company: null,
  location: null,
  url: null,
  sourceType: 'PASTE',
  descriptionText: 'Requirements:\n- Must have experience with Node.js',
} as unknown as Vacancy;

function makeRegistry() {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry;
}

describe('VacancyExtractRunner', () => {
  it('marks active, validates, writes Vacancy.normalized and completes the job', async () => {
    const markCompleted = jest.fn().mockResolvedValue({});
    const update = jest.fn().mockResolvedValue({});
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted,
      markFailed: jest.fn(),
    } as unknown as JobService;
    const prisma = {
      vacancy: { findUnique: jest.fn().mockResolvedValue(vacancyRow), update },
    } as unknown as PrismaService;

    const runner = new VacancyExtractRunner(
      prisma,
      jobs,
      new VacancyRequirementExtractorStub(),
      makeRegistry(),
    );
    await runner.run('job1', 'v1');

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'v1' },
        data: expect.objectContaining({ normalized: expect.anything() }),
      }),
    );
    expect(markCompleted).toHaveBeenCalledWith(
      'job1',
      expect.objectContaining({ requirementsCount: expect.any(Number) }),
    );
  });

  it('fails closed on invalid provider output (no normalized write)', async () => {
    const markFailed = jest.fn().mockResolvedValue({});
    const update = jest.fn().mockResolvedValue({});
    const invalidProvider: VacancyRequirementProvider = {
      extract: () => Promise.resolve({ not: 'valid' } as never),
    };
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn(),
      markFailed,
    } as unknown as JobService;
    const prisma = {
      vacancy: { findUnique: jest.fn().mockResolvedValue(vacancyRow), update },
    } as unknown as PrismaService;

    const runner = new VacancyExtractRunner(prisma, jobs, invalidProvider, makeRegistry());

    await expect(runner.run('job1', 'v1')).rejects.toBeDefined();
    expect(update).not.toHaveBeenCalled();
    expect(markFailed).toHaveBeenCalledWith('job1', expect.stringContaining('validation'));
  });
});
