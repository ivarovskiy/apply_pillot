import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import type {
  DocumentContentCoverLetterV1,
  DocumentContentResumeV1,
  DocumentDownloadDto,
  RenderDocumentDto,
  RenderDocumentResponseDto,
  RenderFormat,
} from '@applypilot/shared-types';
import type { DocumentVersion, GeneratedDocument, Prisma } from '@prisma/client';
import { VALIDATOR_REGISTRY } from '../../../infra/ai/ai-validation.module';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { StorageService } from '../../../infra/storage/storage.service';
import type { DocumentRenderer } from './document-renderer';
import { DocxCoverLetterRenderer } from './docx-cover-letter.renderer';
import { DocxResumeRenderer } from './docx-resume.renderer';
import { HtmlCoverLetterRenderer } from './html-cover-letter.renderer';
import { HtmlResumeRenderer } from './html-resume.renderer';

type VersionWithSeries = DocumentVersion & { series: GeneratedDocument };

/**
 * Renders an existing DocumentVersion (resume OR cover letter) into a downloadable
 * file and stores it via StorageService. Rendering is formatting ONLY: it
 * re-validates the persisted content against the type's schema, never mutates
 * claims/provenance/verification/approval, and only writes back fileKey + renderParams.
 */
@Injectable()
export class RenderDocumentService {
  private readonly resume: Record<RenderFormat, DocumentRenderer<DocumentContentResumeV1>>;
  private readonly cover: Record<RenderFormat, DocumentRenderer<DocumentContentCoverLetterV1>>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    htmlResume: HtmlResumeRenderer,
    docxResume: DocxResumeRenderer,
    htmlCover: HtmlCoverLetterRenderer,
    docxCover: DocxCoverLetterRenderer,
    @Inject(VALIDATOR_REGISTRY) private readonly validators: ValidatorRegistry,
  ) {
    this.resume = { HTML: htmlResume, DOCX: docxResume };
    this.cover = { HTML: htmlCover, DOCX: docxCover };
  }

  async render(
    userId: string,
    versionId: string,
    dto: RenderDocumentDto,
  ): Promise<RenderDocumentResponseDto> {
    const version = await this.requireOwnedVersion(userId, versionId);
    const isCover = version.series.type === 'COVER_LETTER';

    // Re-validate the persisted content against its own schema; never render junk.
    const validatorKey = isCover ? 'document-content-cover-letter' : 'document-content-resume';
    const parsed = this.validators.get(validatorKey, 1).safeParse(version.content);
    if (!parsed.ok) {
      throw new UnprocessableEntityException({
        code: 'DOCUMENT_CONTENT_INVALID',
        message: `Stored content failed ${validatorKey}@1: ${parsed.error.detail}`,
      });
    }
    const submittable = (parsed.value as unknown as { submittable: boolean }).submittable;

    // Non-submittable or not-yet-verified versions are previews and MUST be marked.
    const reviewRequired = version.verificationStatus !== 'VERIFIED' || !submittable;
    const statusLabel = reviewRequired
      ? 'NEEDS REVIEW — NOT APPROVED'
      : version.status === 'APPROVED'
        ? 'APPROVED'
        : 'DRAFT';

    let buffer: Buffer;
    let renderer: { fileName: string; contentType: string };
    if (isCover) {
      const r = this.cover[dto.format];
      buffer = await r.render({
        content: parsed.value as unknown as DocumentContentCoverLetterV1,
        title: 'Cover Letter',
        reviewRequired,
        statusLabel,
      });
      renderer = r;
    } else {
      const r = this.resume[dto.format];
      buffer = await r.render({
        content: parsed.value as unknown as DocumentContentResumeV1,
        title: 'Resume',
        reviewRequired,
        statusLabel,
      });
      renderer = r;
    }

    // Storage key never contains a raw user filename; the bucket stays internal.
    const fileKey = `documents/${userId}/${version.seriesId}/${versionId}/${dto.format}/${renderer.fileName}`;
    await this.storage.putObject(fileKey, buffer, renderer.contentType);

    const renderParams = {
      format: dto.format,
      templateKey: dto.templateKey ?? (isCover ? 'default-cover-letter' : 'default-resume'),
      templateVersion: dto.templateVersion ?? '1.0.0',
      contentType: renderer.contentType,
      reviewRequired,
      renderedAt: new Date().toISOString(),
    };

    // Only fileKey + renderParams change — content/claims/verification/approval untouched.
    await this.prisma.documentVersion.update({
      where: { id: versionId },
      data: { fileKey, renderParams: renderParams as unknown as Prisma.InputJsonValue },
    });

    const { url, expiresAt } = await this.storage.createPresignedDownload(
      fileKey,
      renderer.fileName,
    );
    return {
      versionId,
      format: dto.format,
      fileKey,
      downloadUrl: url,
      expiresAt: expiresAt.toISOString(),
      reviewRequired,
    };
  }

  async download(userId: string, versionId: string): Promise<DocumentDownloadDto> {
    const version = await this.requireOwnedVersion(userId, versionId);
    if (!version.fileKey) {
      throw new ConflictException({
        code: 'DOCUMENT_NOT_RENDERED',
        message: 'This version has not been rendered yet',
      });
    }

    const params = (version.renderParams ?? {}) as { format?: RenderFormat };
    const format: RenderFormat = params.format === 'DOCX' ? 'DOCX' : 'HTML';
    const renderer =
      version.series.type === 'COVER_LETTER' ? this.cover[format] : this.resume[format];
    const { url, expiresAt } = await this.storage.createPresignedDownload(
      version.fileKey,
      renderer.fileName,
    );
    return {
      versionId,
      format,
      fileKey: version.fileKey,
      downloadUrl: url,
      expiresAt: expiresAt.toISOString(),
    };
  }

  private async requireOwnedVersion(userId: string, versionId: string): Promise<VersionWithSeries> {
    const version = await this.prisma.documentVersion.findUnique({
      where: { id: versionId },
      include: { series: true },
    });
    if (!version || version.series.userId !== userId || version.series.deletedAt) {
      throw new NotFoundException('Document version not found');
    }
    return version;
  }
}
