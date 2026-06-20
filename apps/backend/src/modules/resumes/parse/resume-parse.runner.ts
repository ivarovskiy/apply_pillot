import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import type { ParsedResumeContent } from '@applypilot/shared-types';
import type { Prisma } from '@prisma/client';
import { VALIDATOR_REGISTRY } from '../../../infra/ai/ai-validation.module';
import {
  RESUME_TEXT_EXTRACTOR,
  type ResumeTextExtractor,
} from '../../../infra/extraction/resume-text-extractor';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { StorageService } from '../../../infra/storage/storage.service';
import { JobService } from '../../jobs/job.service';
import { RESUME_PARSE_PROVIDER, type ResumeParseProvider } from './resume-parse.provider';

/**
 * One parse job: ACTIVE → download file → extract text → provider.parse →
 * validate (resume-parsed@v1) → Resume PARSED → Job COMPLETED. Fails closed.
 */
@Injectable()
export class ResumeParseRunner {
  private readonly logger = new Logger(ResumeParseRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobService,
    @Inject(RESUME_PARSE_PROVIDER) private readonly provider: ResumeParseProvider,
    @Inject(VALIDATOR_REGISTRY) private readonly validators: ValidatorRegistry,
    private readonly storage: StorageService,
    @Inject(RESUME_TEXT_EXTRACTOR) private readonly extractor: ResumeTextExtractor,
  ) {}

  async run(jobId: string, resumeId: string): Promise<void> {
    await this.jobs.markActive(jobId);
    try {
      const resume = await this.prisma.resume.findUnique({ where: { id: resumeId } });
      if (!resume) throw new Error(`Resume ${resumeId} not found`);

      const buffer = await this.storage.getObjectBuffer(resume.storageKey);
      const extraction = await this.extractor.extract({
        buffer,
        contentType: resume.contentType,
        filename: resume.originalName,
      });
      if (extraction.text.trim().length === 0) {
        throw new Error('Extracted resume text is empty');
      }

      const parsed = await this.provider.parse({
        resumeId: resume.id,
        originalName: resume.originalName,
        contentType: resume.contentType,
        sizeBytes: resume.sizeBytes,
        storageKey: resume.storageKey,
        extractedText: extraction.text,
        extractionWarnings: extraction.warnings,
      });

      // Fail closed: never persist invalid parsed content.
      const validator = this.validators.get<ParsedResumeContent>('resume-parsed', 1);
      const result = validator.safeParse(parsed);
      if (!result.ok) {
        throw new Error(`Parsed content failed resume-parsed@1 validation: ${result.error.detail}`);
      }

      await this.prisma.resume.update({
        where: { id: resumeId },
        data: {
          parsedContent: result.value as unknown as Prisma.InputJsonValue,
          status: 'PARSED',
        },
      });
      await this.jobs.markCompleted(jobId, {
        factsCount: result.value.facts.length,
        charCount: extraction.charCount,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Resume parse failed';
      this.logger.error(`Parse failed for resume ${resumeId}: ${message}`);
      await this.failResume(resumeId);
      await this.jobs.markFailed(jobId, message);
      throw error;
    }
  }

  private async failResume(resumeId: string): Promise<void> {
    try {
      await this.prisma.resume.update({
        where: { id: resumeId },
        data: { status: 'PARSE_FAILED' },
      });
    } catch {
      // resume may not exist; the job is already marked failed.
    }
  }
}
