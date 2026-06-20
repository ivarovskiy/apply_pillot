import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import type { DocumentDto, DocumentVersionDto } from '@applypilot/shared-types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedUser } from '../auth/types';
import { DocumentsService } from './documents.service';

@Controller('documents')
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<DocumentDto[]> {
    return this.documents.list(user.id);
  }

  // Declared before ':id' so the literal "versions" segment is never captured as an id.
  @Get('versions/:versionId')
  getVersion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('versionId', ParseUUIDPipe) versionId: string,
  ): Promise<DocumentVersionDto> {
    return this.documents.getVersion(user.id, versionId);
  }

  @Get(':id')
  get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentDto> {
    return this.documents.get(user.id, id);
  }

  /** Archive (soft-delete) a document series; immutable versions/snapshots are preserved. */
  @Delete(':id')
  @HttpCode(204)
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.documents.archive(user.id, id);
  }
}
