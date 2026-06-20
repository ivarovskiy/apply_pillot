import type { DocumentDto, DocumentVersionDto } from '@applypilot/shared-types';
import type { DocumentVersion, GeneratedDocument } from '@prisma/client';

export type SeriesWithVersions = GeneratedDocument & { versions: DocumentVersion[] };

export function toDocumentDto(series: SeriesWithVersions): DocumentDto {
  return {
    id: series.id,
    type: series.type,
    vacancyId: series.vacancyId,
    matchResultId: series.matchResultId,
    generationMode: series.generationMode,
    currentVersionId: series.currentVersionId,
    approvedVersionId: series.approvedVersionId,
    versions: series.versions.map((v) => ({
      id: v.id,
      version: v.version,
      status: v.status,
      verificationStatus: v.verificationStatus,
      unverifiedClaimCount: v.unverifiedClaimCount,
      createdAt: v.createdAt.toISOString(),
    })),
    createdAt: series.createdAt.toISOString(),
  };
}

export function toDocumentVersionDto(version: DocumentVersion): DocumentVersionDto {
  return {
    id: version.id,
    seriesId: version.seriesId,
    type: version.type,
    version: version.version,
    status: version.status,
    verificationStatus: version.verificationStatus,
    content: version.content,
    sourceSnapshot: version.sourceSnapshot,
    contentHash: version.contentHash,
    snapshotHash: version.snapshotHash,
    unverifiedClaimCount: version.unverifiedClaimCount,
    unverifiedClaims: version.unverifiedClaims ?? null,
    templateKey: version.templateKey,
    templateVersion: version.templateVersion,
    renderParams: version.renderParams ?? null,
    fileKey: version.fileKey,
    createdAt: version.createdAt.toISOString(),
  };
}
