import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { MatchResultDto } from '@applypilot/shared-types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { MatchingService } from './matching.service';

/**
 * Vacancy-scoped match lookups. Shares the `vacancies` path prefix with
 * VacanciesController; the `:id/matches/latest` route is more specific than `:id`,
 * so the two never collide.
 */
@Controller('vacancies')
@UseGuards(JwtAuthGuard)
export class VacancyMatchesController {
  constructor(private readonly matching: MatchingService) {}

  @Get(':id/matches/latest')
  latest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MatchResultDto> {
    return this.matching.latestForVacancy(user.id, id);
  }
}
