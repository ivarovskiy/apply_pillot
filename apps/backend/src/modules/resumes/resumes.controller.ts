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
  type JobAccepted,
  type ResumeDto,
  type ResumeParseStatusDto,
  type UploadResumeDto,
  type UploadResumeResponseDto,
  UploadResumeSchema,
} from '@applypilot/shared-types';
import type { HttpResponseLike } from '../../shared/http/http.types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { ResumesService } from './resumes.service';

@Controller('resumes')
@UseGuards(JwtAuthGuard)
export class ResumesController {
  constructor(private readonly resumes: ResumesService) {}

  @Post('upload')
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UploadResumeSchema)) dto: UploadResumeDto,
  ): Promise<UploadResumeResponseDto> {
    return this.resumes.registerUpload(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<ResumeDto[]> {
    return this.resumes.list(user.id);
  }

  @Post(':id/parse')
  async parse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res({ passthrough: true }) res: HttpResponseLike,
  ): Promise<JobAccepted | ResumeParseStatusDto> {
    const result = await this.resumes.requestParse(user.id, id);
    res.status(result.statusCode);
    return result.body;
  }

  @Get(':id/parse-status')
  parseStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeParseStatusDto> {
    return this.resumes.getParseStatus(user.id, id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeDto> {
    return this.resumes.get(user.id, id);
  }

  /** Archive (soft-delete) a resume so it leaves the active list and selectors. */
  @Delete(':id')
  @HttpCode(204)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.resumes.archive(user.id, id);
  }
}
