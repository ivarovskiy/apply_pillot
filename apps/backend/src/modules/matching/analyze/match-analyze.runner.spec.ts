import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import { MatchAnalyzeRunner } from './match-analyze.runner';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { JobService } from '../../jobs/job.service';

const validParsed = {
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

const validNormalized = {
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

const input = { userId: 'u1', resumeId: 'res-1', vacancyId: 'vac-1', inputHash: 'sha256:abc' };

function makeRegistry() {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry;
}

function makeJobs(): {
  jobs: JobService;
  markCompleted: jest.Mock;
  markFailed: jest.Mock;
} {
  const markCompleted = jest.fn().mockResolvedValue({});
  const markFailed = jest.fn().mockResolvedValue({});
  const jobs = {
    markActive: jest.fn().mockResolvedValue({}),
    markCompleted,
    markFailed,
  } as unknown as JobService;
  return { jobs, markCompleted, markFailed };
}

describe('MatchAnalyzeRunner', () => {
  it('persists a MatchResult and completes the job', async () => {
    const upsert = jest.fn().mockResolvedValue({ id: 'match-1' });
    const prisma = {
      resume: {
        findUnique: jest.fn().mockResolvedValue({ id: 'res-1', parsedContent: validParsed }),
      },
      vacancy: {
        findUnique: jest.fn().mockResolvedValue({ id: 'vac-1', normalized: validNormalized }),
      },
      matchResult: { upsert },
    } as unknown as PrismaService;
    const { jobs, markCompleted } = makeJobs();

    const runner = new MatchAnalyzeRunner(prisma, jobs, makeRegistry());
    await runner.run('job1', input);

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { inputHash: 'sha256:abc' } }),
    );
    expect(markCompleted).toHaveBeenCalledWith(
      'job1',
      expect.objectContaining({ refId: 'match-1', score: expect.any(Number) }),
    );
  });

  it('fails closed on invalid parsedContent (no MatchResult write)', async () => {
    const upsert = jest.fn();
    const prisma = {
      resume: {
        findUnique: jest.fn().mockResolvedValue({ id: 'res-1', parsedContent: { not: 'valid' } }),
      },
      vacancy: {
        findUnique: jest.fn().mockResolvedValue({ id: 'vac-1', normalized: validNormalized }),
      },
      matchResult: { upsert },
    } as unknown as PrismaService;
    const { jobs, markFailed } = makeJobs();

    const runner = new MatchAnalyzeRunner(prisma, jobs, makeRegistry());
    await expect(runner.run('job1', input)).rejects.toBeDefined();
    expect(upsert).not.toHaveBeenCalled();
    expect(markFailed).toHaveBeenCalledWith('job1', expect.stringContaining('validation'));
  });

  it('fails closed on invalid normalized vacancy (no MatchResult write)', async () => {
    const upsert = jest.fn();
    const prisma = {
      resume: {
        findUnique: jest.fn().mockResolvedValue({ id: 'res-1', parsedContent: validParsed }),
      },
      vacancy: {
        findUnique: jest.fn().mockResolvedValue({ id: 'vac-1', normalized: { not: 'valid' } }),
      },
      matchResult: { upsert },
    } as unknown as PrismaService;
    const { jobs, markFailed } = makeJobs();

    const runner = new MatchAnalyzeRunner(prisma, jobs, makeRegistry());
    await expect(runner.run('job1', input)).rejects.toBeDefined();
    expect(upsert).not.toHaveBeenCalled();
    expect(markFailed).toHaveBeenCalledWith('job1', expect.stringContaining('validation'));
  });
});
