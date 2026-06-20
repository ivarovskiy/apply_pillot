import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

/**
 * Stage 7A: application tracker. Manual tracking only — links immutable approved
 * DocumentVersion ids, tracks status transitions, and appends an immutable event
 * timeline. No auto-apply, no external integrations, no queue processors, no AI.
 */
@Module({
  imports: [AuthModule],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
})
export class ApplicationsModule {}
