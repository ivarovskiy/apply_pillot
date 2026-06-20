import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JobService } from './job.service';
import { JobsController } from './jobs.controller';

@Module({
  imports: [AuthModule],
  controllers: [JobsController],
  providers: [JobService],
  exports: [JobService],
})
export class JobsModule {}
