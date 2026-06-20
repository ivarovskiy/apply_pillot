import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import type { ParsedResumeContent } from '@applypilot/shared-types';
import type { Resume } from '@prisma/client';
import { ResumeParseRunner } from './resume-parse.runner';
import { ResumeParserStub } from './resume-parser.stub';
import type { ResumeParseProvider } from './resume-parse.provider';
import type { ResumeTextExtractor } from '../../../infra/extraction/resume-text-extractor';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { StorageService } from '../../../infra/storage/storage.service';
import { JobService } from '../../jobs/job.service';

const resumeRow = {
  id: 'r1',
  originalName: 'cv.pdf',
  contentType: 'application/pdf',
  sizeBytes: 100,
  storageKey: 'resumes/u1/r1/original.pdf',
} as unknown as Resume;

const validContent: ParsedResumeContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: null, email: null, phone: null, location: null, links: [] },
  summary: null,
  skills: [],
  experience: [],
  education: [],
  certifications: [],
  facts: [{ id: 'f1', type: 'T', text: 'x', confidence: 1, source: 'stub' }],
};

function makeRegistry() {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry;
}

const storage = {
  getObjectBuffer: jest.fn().mockResolvedValue(Buffer.from('file-bytes')),
} as unknown as StorageService;

function extractorReturning(text: string): ResumeTextExtractor {
  return {
    extract: jest.fn().mockResolvedValue({
      text,
      charCount: text.length,
      extractionSource: 'pdf',
      warnings: [],
    }),
  };
}

describe('ResumeParseRunner', () => {
  it('downloads, extracts, validates, persists PARSED, and completes the job', async () => {
    const markCompleted = jest.fn().mockResolvedValue({});
    const update = jest.fn().mockResolvedValue({});
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted,
      markFailed: jest.fn(),
    } as unknown as JobService;
    const prisma = {
      resume: { findUnique: jest.fn().mockResolvedValue(resumeRow), update },
    } as unknown as PrismaService;

    const runner = new ResumeParseRunner(
      prisma,
      jobs,
      new ResumeParserStub(),
      makeRegistry(),
      storage,
      extractorReturning('Senior Engineer\nGo'),
    );
    await runner.run('job1', 'r1');

    expect(storage.getObjectBuffer).toHaveBeenCalledWith('resumes/u1/r1/original.pdf');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'PARSED' }) }),
    );
    expect(markCompleted).toHaveBeenCalledWith(
      'job1',
      expect.objectContaining({ factsCount: 2, charCount: expect.any(Number) }),
    );
  });

  it('passes the extracted text to the provider', async () => {
    const parse = jest.fn().mockResolvedValue(validContent);
    const provider: ResumeParseProvider = { parse };
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn().mockResolvedValue({}),
      markFailed: jest.fn(),
    } as unknown as JobService;
    const prisma = {
      resume: { findUnique: jest.fn().mockResolvedValue(resumeRow), update: jest.fn() },
    } as unknown as PrismaService;

    const runner = new ResumeParseRunner(
      prisma,
      jobs,
      provider,
      makeRegistry(),
      storage,
      extractorReturning('Hello resume text'),
    );
    await runner.run('job1', 'r1');

    expect(parse).toHaveBeenCalledWith(
      expect.objectContaining({
        extractedText: 'Hello resume text',
        storageKey: resumeRow.storageKey,
      }),
    );
  });

  it('fails closed on empty extracted text', async () => {
    const markFailed = jest.fn().mockResolvedValue({});
    const update = jest.fn().mockResolvedValue({});
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn(),
      markFailed,
    } as unknown as JobService;
    const prisma = {
      resume: { findUnique: jest.fn().mockResolvedValue(resumeRow), update },
    } as unknown as PrismaService;

    const runner = new ResumeParseRunner(
      prisma,
      jobs,
      new ResumeParserStub(),
      makeRegistry(),
      storage,
      extractorReturning('   '),
    );

    await expect(runner.run('job1', 'r1')).rejects.toBeDefined();
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'PARSE_FAILED' } }),
    );
    expect(markFailed).toHaveBeenCalledWith('job1', expect.stringContaining('empty'));
  });

  it('fails closed on invalid provider output', async () => {
    const markFailed = jest.fn().mockResolvedValue({});
    const invalidProvider: ResumeParseProvider = {
      parse: () => Promise.resolve({ nope: true } as unknown as ParsedResumeContent),
    };
    const jobs = {
      markActive: jest.fn().mockResolvedValue({}),
      markCompleted: jest.fn(),
      markFailed,
    } as unknown as JobService;
    const prisma = {
      resume: { findUnique: jest.fn().mockResolvedValue(resumeRow), update: jest.fn() },
    } as unknown as PrismaService;

    const runner = new ResumeParseRunner(
      prisma,
      jobs,
      invalidProvider,
      makeRegistry(),
      storage,
      extractorReturning('some text'),
    );

    await expect(runner.run('job1', 'r1')).rejects.toBeDefined();
    expect(markFailed).toHaveBeenCalledWith('job1', expect.stringContaining('validation'));
  });
});
