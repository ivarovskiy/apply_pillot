import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  type AddCertificationDto,
  AddCertificationSchema,
  type AddEducationDto,
  AddEducationSchema,
  type AddExperienceDto,
  AddExperienceSchema,
  type AddSkillDto,
  AddSkillSchema,
  type CertificationDto,
  type EducationDto,
  type ExperienceDto,
  type ProfileDto,
  type SkillDto,
  type UpdateProfileDto,
  UpdateProfileSchema,
} from '@applypilot/shared-types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { ProfileService } from './profile.service';

@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<ProfileDto> {
    return this.profile.getProfile(user.id);
  }

  @Put()
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(UpdateProfileSchema)) dto: UpdateProfileDto,
  ): Promise<ProfileDto> {
    return this.profile.upsertProfile(user.id, dto);
  }

  @Post('skills')
  addSkill(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AddSkillSchema)) dto: AddSkillDto,
  ): Promise<SkillDto> {
    return this.profile.addSkill(user.id, dto);
  }

  @Post('experience')
  addExperience(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AddExperienceSchema)) dto: AddExperienceDto,
  ): Promise<ExperienceDto> {
    return this.profile.addExperience(user.id, dto);
  }

  @Post('education')
  addEducation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AddEducationSchema)) dto: AddEducationDto,
  ): Promise<EducationDto> {
    return this.profile.addEducation(user.id, dto);
  }

  @Post('certifications')
  addCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(AddCertificationSchema)) dto: AddCertificationDto,
  ): Promise<CertificationDto> {
    return this.profile.addCertification(user.id, dto);
  }

  @Delete('skills/:id')
  @HttpCode(204)
  removeSkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.removeSkill(user.id, id);
  }

  @Delete('experience/:id')
  @HttpCode(204)
  removeExperience(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.removeExperience(user.id, id);
  }

  @Delete('education/:id')
  @HttpCode(204)
  removeEducation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.removeEducation(user.id, id);
  }

  @Delete('certifications/:id')
  @HttpCode(204)
  removeCertification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.profile.removeCertification(user.id, id);
  }
}
