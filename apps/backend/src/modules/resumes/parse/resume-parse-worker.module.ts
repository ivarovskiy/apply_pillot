import { Module } from '@nestjs/common';
import { OpenAiModule } from '../../../infra/ai/openai/openai.module';
import { ExtractionModule } from '../../../infra/extraction/extraction.module';
import { AppConfigService } from '../../../shared/config/config.service';
import { JobsModule } from '../../jobs/jobs.module';
import { OpenAiResumeParseProvider } from './openai-resume-parse.provider';
import { ParseResumeProcessor } from './parse-resume.processor';
import { ResumeParseRunner } from './resume-parse.runner';
import { RESUME_PARSE_PROVIDER, type ResumeParseProvider } from './resume-parse.provider';
import { ResumeParserStub } from './resume-parser.stub';

/**
 * Registers the PARSE_RESUME processor and selects the parse provider from
 * config (stub by default, OpenAI when RESUME_PARSE_PROVIDER=openai). Imported
 * only by WorkerModule so the API process never runs the worker.
 */
@Module({
  imports: [JobsModule, OpenAiModule, ExtractionModule],
  providers: [
    ResumeParserStub,
    OpenAiResumeParseProvider,
    {
      provide: RESUME_PARSE_PROVIDER,
      inject: [AppConfigService, ResumeParserStub, OpenAiResumeParseProvider],
      useFactory: (
        config: AppConfigService,
        stub: ResumeParserStub,
        openai: OpenAiResumeParseProvider,
      ): ResumeParseProvider => (config.resumeParseProvider === 'openai' ? openai : stub),
    },
    ResumeParseRunner,
    ParseResumeProcessor,
  ],
})
export class ResumeParseWorkerModule {}
