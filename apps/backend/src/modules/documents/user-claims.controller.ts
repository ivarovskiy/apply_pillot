import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  type CreateUserClaimDto,
  CreateUserClaimSchema,
  type UserClaimDto,
} from '@applypilot/shared-types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { UserClaimsService } from './user-claims.service';

@Controller('user-claims')
@UseGuards(JwtAuthGuard)
export class UserClaimsController {
  constructor(private readonly claims: UserClaimsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(CreateUserClaimSchema)) dto: CreateUserClaimDto,
  ): Promise<UserClaimDto> {
    return this.claims.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<UserClaimDto[]> {
    return this.claims.list(user.id);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<UserClaimDto> {
    return this.claims.get(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.claims.remove(user.id, id);
  }
}
