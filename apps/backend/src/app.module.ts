import { Module } from '@nestjs/common';
import { ConfigModule } from './shared/config/config.module';
import { PrismaModule } from './infra/prisma/prisma.module';
import { RedisModule } from './infra/redis/redis.module';
import { QueueModule } from './infra/queue/queue.module';
import { AiModule } from './infra/ai/ai.module';
import { AiValidationModule } from './infra/ai/ai-validation.module';
import { StorageModule } from './infra/storage/storage.module';
import { HealthModule } from './modules/health/health.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProfileModule } from './modules/profile/profile.module';
import { ResumesModule } from './modules/resumes/resumes.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { VacanciesModule } from './modules/vacancies/vacancies.module';
import { MatchingModule } from './modules/matching/matching.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { ApplicationsModule } from './modules/applications/applications.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    RedisModule,
    QueueModule,
    AiModule,
    AiValidationModule,
    StorageModule,
    HealthModule,
    UsersModule,
    AuthModule,
    ProfileModule,
    ResumesModule,
    JobsModule,
    VacanciesModule,
    MatchingModule,
    DocumentsModule,
    ApplicationsModule,
  ],
})
export class AppModule {}
