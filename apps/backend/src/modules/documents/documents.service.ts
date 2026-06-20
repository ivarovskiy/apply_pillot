import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { DocumentDto, DocumentVersionDto } from '@applypilot/shared-types';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { toDocumentDto, toDocumentVersionDto } from './document.mappers';

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<DocumentDto[]> {
    const series = await this.prisma.generatedDocument.findMany({
      where: { userId, deletedAt: null },
      include: { versions: { orderBy: { version: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return series.map(toDocumentDto);
  }

  async get(userId: string, id: string): Promise<DocumentDto> {
    const series = await this.prisma.generatedDocument.findFirst({
      where: { id, userId, deletedAt: null },
      include: { versions: { orderBy: { version: 'asc' } } },
    });
    if (!series) throw new NotFoundException('Document not found');
    return toDocumentDto(series);
  }

  /**
   * Archive (soft-delete) a generated document series. This is archive-only by
   * design: the immutable DocumentVersion rows are never touched, so application
   * submission snapshots and version history (and their stored hashes) stay
   * readable and coherent — even for applications that reference this series.
   * The series is only hidden from the active document lists/selectors.
   */
  async archive(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.generatedDocument.updateMany({
      where: { id, userId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException('Document not found');
  }

  /** A version is visible only when the current user owns its parent series. */
  async getVersion(userId: string, versionId: string): Promise<DocumentVersionDto> {
    const version = await this.prisma.documentVersion.findUnique({
      where: { id: versionId },
      include: { series: true },
    });
    if (!version || version.series.userId !== userId || version.series.deletedAt) {
      throw new NotFoundException('Document version not found');
    }
    return toDocumentVersionDto(version);
  }

  /**
   * Approve a version as final application content. Only verified, fully-evidenced
   * versions may be approved; aspirational drafts and versions carrying unverified
   * claims are blocked. Idempotent for an already-approved version.
   */
  async approveVersion(userId: string, versionId: string): Promise<DocumentVersionDto> {
    const version = await this.prisma.documentVersion.findUnique({
      where: { id: versionId },
      include: { series: true },
    });
    if (!version || version.series.userId !== userId || version.series.deletedAt) {
      throw new NotFoundException('Document version not found');
    }

    if (version.status === 'APPROVED') {
      return toDocumentVersionDto(version); // idempotent
    }

    if (version.verificationStatus !== 'VERIFIED' || version.unverifiedClaimCount !== 0) {
      throw new UnprocessableEntityException({
        code: 'DOCUMENT_NOT_VERIFIED',
        message: 'Only a verified version with no unverified claims can be approved',
      });
    }

    const [approved] = await this.prisma.$transaction([
      this.prisma.documentVersion.update({
        where: { id: versionId },
        data: { status: 'APPROVED' },
      }),
      this.prisma.generatedDocument.update({
        where: { id: version.seriesId },
        data: { approvedVersionId: versionId },
      }),
    ]);
    return toDocumentVersionDto(approved);
  }
}
