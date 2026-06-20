import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  type DocumentDownloadDto,
  type RenderDocumentDto,
  type RenderDocumentResponseDto,
  RenderDocumentSchema,
} from '@applypilot/shared-types';
import { ZodValidationPipe } from '../../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../../auth/types';
import { RenderDocumentService } from './render-document.service';

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentRenderController {
  constructor(private readonly render: RenderDocumentService) {}

  @Post('versions/:versionId/render')
  renderVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body(new ZodValidationPipe(RenderDocumentSchema)) dto: RenderDocumentDto,
  ): Promise<RenderDocumentResponseDto> {
    return this.render.render(user.id, versionId, dto);
  }

  @Get('versions/:versionId/download')
  download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ): Promise<DocumentDownloadDto> {
    return this.render.download(user.id, versionId);
  }
}
