import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  type AnalyzeMatchDto,
  AnalyzeMatchSchema,
  type JobAccepted,
  type MatchResultDto,
} from '@applypilot/shared-types';
import type { HttpResponseLike } from '../../shared/http/http.types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { MatchingService } from './matching.service';

@Controller('matches')
@UseGuards(JwtAuthGuard)
export class MatchingController {
  constructor(private readonly matching: MatchingService) {}

  @Post('analyze')
  async analyze(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AnalyzeMatchSchema)) dto: AnalyzeMatchDto,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<JobAccepted | MatchResultDto> {
    const result = await this.matching.analyze(user.id, dto);
    res.status(result.statusCode);
    return result.body;
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('vacancyId') vacancyId?: string,
    @Query('resumeId') resumeId?: string,
    @Query('minScore') minScore?: string,
  ): Promise<MatchResultDto[]> {
    const parsedMinScore = minScore !== undefined ? Number.parseInt(minScore, 10) : undefined;
    return this.matching.list(user.id, {
      vacancyId,
      resumeId,
      minScore: Number.isFinite(parsedMinScore) ? parsedMinScore : undefined,
    });
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MatchResultDto> {
    return this.matching.get(user.id, id);
  }

  /** Archive (soft-delete) a match result; document/application history is preserved. */
  @Delete(':id')
  @HttpCode(204)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.matching.archive(user.id, id);
  }
}
