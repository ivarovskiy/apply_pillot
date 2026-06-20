import { Module } from '@nestjs/common';
import { AppModule } from './app.module';
import { ResumeParseWorkerModule } from './modules/resumes/parse/resume-parse-worker.module';
import { VacancyExtractWorkerModule } from './modules/vacancies/extract/vacancy-extract-worker.module';
import { MatchAnalyzeWorkerModule } from './modules/matching/analyze/match-analyze-worker.module';

/**
 * Worker root module: the full app (for shared providers/config) plus the
 * BullMQ processors. Booted by worker.ts; the API (main.ts) boots AppModule
 * only, so the API never runs processors.
 */
@Module({
  imports: [
    AppModule,
    ResumeParseWorkerModule,
    VacancyExtractWorkerModule,
    MatchAnalyzeWorkerModule,
  ],
})
export class WorkerModule {}
