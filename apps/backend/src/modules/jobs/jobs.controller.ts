import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { JobStatusDto } from '@applypilot/shared-types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { JobService } from './job.service';

@Controller('jobs')
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private readonly jobs: JobService) {}

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<JobStatusDto> {
    return this.jobs.getForUser(user.id, id);
  }
}
