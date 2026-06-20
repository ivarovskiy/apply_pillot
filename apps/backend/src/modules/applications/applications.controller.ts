import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  type ApplicationDetailDto,
  type ApplicationDto,
  type ApplicationEventDto,
  ApplicationStatus,
  type CreateApplicationDto,
  CreateApplicationSchema,
  type UpdateApplicationStatusDto,
  UpdateApplicationStatusSchema,
} from '@applypilot/shared-types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { ApplicationsService } from './applications.service';

@Controller('applications')
@UseGuards(JwtAuthGuard)
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateApplicationSchema)) dto: CreateApplicationDto,
  ): Promise<ApplicationDto> {
    return this.applications.create(user.id, dto);
  }

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('vacancyId') vacancyId?: string,
    @Query('status') status?: string,
  ): Promise<ApplicationDto[]> {
    const parsedStatus = ApplicationStatus.safeParse(status);
    return this.applications.list(user.id, {
      vacancyId,
      status: parsedStatus.success ? parsedStatus.data : undefined,
    });
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationDetailDto> {
    return this.applications.get(user.id, id);
  }

  @Patch(':id/status')
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(UpdateApplicationStatusSchema)) dto: UpdateApplicationStatusDto,
  ): Promise<ApplicationDto> {
    return this.applications.updateStatus(user.id, id, dto);
  }

  @Get(':id/events')
  events(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationEventDto[]> {
    return this.applications.events(user.id, id);
  }

  /** Archive (soft-delete) an application; submitted history is preserved. */
  @Delete(':id')
  @HttpCode(204)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.applications.archive(user.id, id);
  }
}
