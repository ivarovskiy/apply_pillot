import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import type { ParsedResumeContent, VacancyNormalizedV1 } from '@applypilot/shared-types';
import type { Prisma } from '@prisma/client';
import { VALIDATOR_REGISTRY } from '../../../infra/ai/ai-validation.module';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { JobService } from '../../jobs/job.service';
import { EMBEDDING_MODEL, SCORING_VERSION, analyzeMatch } from '../engine/match-engine';

export interface MatchAnalyzeInput {
  userId: string;
  resumeId: string;
  vacancyId: string;
  inputHash: string;
}

/**
 * One match-analysis job: ACTIVE → load resume + vacancy → validate both JSON blobs
 * through the ValidatorRegistry → run the deterministic engine → persist MatchResult →
 * Job COMPLETED with result.refId. Fails closed (no MatchResult on invalid input).
 */
@Injectable()
export class MatchAnalyzeRunner {
  private readonly logger = new Logger(MatchAnalyzeRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobService,
    @Inject(VALIDATOR_REGISTRY) private readonly validators: ValidatorRegistry,
  ) {}

  async run(jobId: string, input: MatchAnalyzeInput): Promise<void> {
    await this.jobs.markActive(jobId);
    try {
      const resume = await this.prisma.resume.findUnique({ where: { id: input.resumeId } });
      if (!resume || !resume.parsedContent) {
        throw new Error(`Resume ${input.resumeId} has no parsed content`);
      }
      const vacancy = await this.prisma.vacancy.findUnique({ where: { id: input.vacancyId } });
      if (!vacancy || !vacancy.normalized) {
        throw new Error(`Vacancy ${input.vacancyId} has no normalized requirements`);
      }

      const resumeValidator = this.validators.get<ParsedResumeContent>('resume-parsed', 1);
      const parsed = resumeValidator.safeParse(resume.parsedContent);
      if (!parsed.ok) {
        throw new Error(`Resume failed resume-parsed@1 validation: ${parsed.error.detail}`);
      }

      const vacancyValidator = this.validators.get<VacancyNormalizedV1>('vacancy-normalized', 1);
      const normalized = vacancyValidator.safeParse(vacancy.normalized);
      if (!normalized.ok) {
        throw new Error(
          `Vacancy failed vacancy-normalized@1 validation: ${normalized.error.detail}`,
        );
      }
      if (normalized.value.requirements.length === 0) {
        throw new Error('Vacancy has no requirements to match against');
      }

      const { score, analysis } = analyzeMatch(parsed.value, normalized.value);

      const match = await this.prisma.matchResult.upsert({
        where: { inputHash: input.inputHash },
        create: {
          userId: input.userId,
          vacancyId: input.vacancyId,
          resumeId: input.resumeId,
          score,
          scoringVersion: SCORING_VERSION,
          inputHash: input.inputHash,
          analysis: analysis as unknown as Prisma.InputJsonValue,
          embeddingModel: EMBEDDING_MODEL,
        },
        update: { score, analysis: analysis as unknown as Prisma.InputJsonValue },
      });

      await this.jobs.markCompleted(jobId, { refId: match.id, score });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Match analysis failed';
      this.logger.error(`Match analysis failed for job ${jobId}: ${message}`);
      await this.jobs.markFailed(jobId, message);
      throw error;
    }
  }
}
