import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  type ImportVacancyDto,
  ImportVacancySchema,
  type JobAccepted,
  type VacancyDto,
} from '@applypilot/shared-types';
import type { HttpResponseLike } from '../../shared/http/http.types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { VacanciesService } from './vacancies.service';

@Controller('vacancies')
@UseGuards(JwtAuthGuard)
export class VacanciesController {
  constructor(private readonly vacancies: VacanciesService) {}

  @Post('import')
  import(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ImportVacancySchema)) dto: ImportVacancyDto,
  ): Promise<VacancyDto> {
    return this.vacancies.import(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<VacancyDto[]> {
    return this.vacancies.list(user.id);
  }

  @Post(':id/extract-requirements')
  async extract(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<JobAccepted | VacancyDto> {
    const result = await this.vacancies.requestExtraction(user.id, id);
    res.status(result.statusCode);
    return result.body;
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<VacancyDto> {
    return this.vacancies.get(user.id, id);
  }

  /** Archive a vacancy for the current user (hidden from the active workspace). */
  @Delete(':id')
  @HttpCode(204)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.vacancies.archive(user.id, id);
  }
}
