import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import {
  type DocumentVersionDto,
  type GenerateCoverLetterDocumentDto,
  GenerateCoverLetterDocumentSchema,
  type GenerateResumeDocumentDto,
  GenerateResumeDocumentSchema,
} from '@applypilot/shared-types';
import { ZodValidationPipe } from '../../shared/pipes/zod-validation.pipe';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { DocumentGenerationService } from './document-generation.service';
import { DocumentsService } from './documents.service';

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentGenerationController {
  constructor(
    private readonly generation: DocumentGenerationService,
    private readonly documents: DocumentsService,
  ) {}

  @Post('generate/resume')
  generateResume(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(GenerateResumeDocumentSchema)) dto: GenerateResumeDocumentDto,
  ): Promise<DocumentVersionDto> {
    return this.generation.generateResume(user.id, dto);
  }

  @Post('generate/cover-letter')
  generateCoverLetter(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(GenerateCoverLetterDocumentSchema))
    dto: GenerateCoverLetterDocumentDto,
  ): Promise<DocumentVersionDto> {
    return this.generation.generateCoverLetter(user.id, dto);
  }

  @Post('versions/:versionId/approve')
  @HttpCode(200)
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ): Promise<DocumentVersionDto> {
    return this.documents.approveVersion(user.id, versionId);
  }
}
