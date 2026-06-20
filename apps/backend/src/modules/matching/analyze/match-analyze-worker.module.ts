import { Module } from '@nestjs/common';
import { JobsModule } from '../../jobs/jobs.module';
import { AnalyzeMatchProcessor } from './analyze-match.processor';
import { MatchAnalyzeRunner } from './match-analyze.runner';

/**
 * Registers the ANALYZE_MATCH processor and the deterministic match runner.
 * Imported only by WorkerModule so the API process never runs the worker.
 */
@Module({
  imports: [JobsModule],
  providers: [MatchAnalyzeRunner, AnalyzeMatchProcessor],
})
export class MatchAnalyzeWorkerModule {}
