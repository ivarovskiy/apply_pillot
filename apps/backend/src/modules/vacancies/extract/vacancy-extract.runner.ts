import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import type { VacancyNormalizedV1 } from '@applypilot/shared-types';
import type { Prisma } from '@prisma/client';
import { VALIDATOR_REGISTRY } from '../../../infra/ai/ai-validation.module';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { JobService } from '../../jobs/job.service';
import {
  VACANCY_EXTRACT_PROVIDER,
  type VacancyRequirementProvider,
} from './vacancy-requirement.provider';

/**
 * One extraction job: ACTIVE → provider.extract → validate (vacancy-normalized@v1) →
 * Vacancy.normalized → Job COMPLETED. Fails closed (never writes invalid output).
 */
@Injectable()
export class VacancyExtractRunner {
  private readonly logger = new Logger(VacancyExtractRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobService,
    @Inject(VACANCY_EXTRACT_PROVIDER) private readonly provider: VacancyRequirementProvider,
    @Inject(VALIDATOR_REGISTRY) private readonly validators: ValidatorRegistry,
  ) {}

  async run(jobId: string, vacancyId: string): Promise<void> {
    await this.jobs.markActive(jobId);
    try {
      const vacancy = await this.prisma.vacancy.findUnique({ where: { id: vacancyId } });
      if (!vacancy) throw new Error(`Vacancy ${vacancyId} not found`);
      if (vacancy.descriptionText.trim().length === 0) {
        throw new Error('Vacancy description is empty');
      }

      const normalized = await this.provider.extract({
        vacancyId: vacancy.id,
        title: vacancy.title,
        company: vacancy.company,
        location: vacancy.location,
        url: vacancy.url,
        sourceType: vacancy.sourceType,
        descriptionText: vacancy.descriptionText,
      });

      const validator = this.validators.get<VacancyNormalizedV1>('vacancy-normalized', 1);
      const result = validator.safeParse(normalized);
      if (!result.ok) {
        throw new Error(
          `Normalized vacancy failed vacancy-normalized@1 validation: ${result.error.detail}`,
        );
      }
      // Empty requirements for a non-empty vacancy is treated as a failed extraction.
      if (result.value.requirements.length === 0) {
        throw new Error('Extraction produced no requirements for a non-empty vacancy');
      }

      await this.prisma.vacancy.update({
        where: { id: vacancyId },
        data: { normalized: result.value as unknown as Prisma.InputJsonValue },
      });
      await this.jobs.markCompleted(jobId, { requirementsCount: result.value.requirements.length });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Vacancy extraction failed';
      this.logger.error(`Extraction failed for vacancy ${vacancyId}: ${message}`);
      await this.jobs.markFailed(jobId, message);
      throw error;
    }
  }
}
