import { Module } from '@nestjs/common';
import { OpenAiModule } from '../../../infra/ai/openai/openai.module';
import { AppConfigService } from '../../../shared/config/config.service';
import { JobsModule } from '../../jobs/jobs.module';
import { ExtractRequirementsProcessor } from './extract-requirements.processor';
import { OpenAiVacancyRequirementProvider } from './openai-vacancy-requirement.provider';
import { VacancyExtractRunner } from './vacancy-extract.runner';
import {
  VACANCY_EXTRACT_PROVIDER,
  type VacancyRequirementProvider,
} from './vacancy-requirement.provider';
import { VacancyRequirementExtractorStub } from './vacancy-requirement-extractor.stub';

/**
 * Registers the EXTRACT_REQUIREMENTS processor and selects the extraction
 * provider from config (stub by default, OpenAI when VACANCY_EXTRACT_PROVIDER=openai).
 * Imported only by WorkerModule so the API process never runs the worker.
 */
@Module({
  imports: [JobsModule, OpenAiModule],
  providers: [
    VacancyRequirementExtractorStub,
    OpenAiVacancyRequirementProvider,
    {
      provide: VACANCY_EXTRACT_PROVIDER,
      inject: [AppConfigService, VacancyRequirementExtractorStub, OpenAiVacancyRequirementProvider],
      useFactory: (
        config: AppConfigService,
        stub: VacancyRequirementExtractorStub,
        openai: OpenAiVacancyRequirementProvider,
      ): VacancyRequirementProvider => (config.vacancyExtractProvider === 'openai' ? openai : stub),
    },
    VacancyExtractRunner,
    ExtractRequirementsProcessor,
  ],
})
export class VacancyExtractWorkerModule {}
