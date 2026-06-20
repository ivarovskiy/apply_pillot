import { z } from 'zod';
import type { DocumentType, DocumentVersionStatus, VerificationStatus } from '../enums/document';
import { DocumentGenerationModeSchema } from './document';
import type { ClaimProvenance, ClaimSource, DocumentGenerationMode } from './document';

/** Request body for POST /documents/generate/resume. */
export const GenerateResumeDocumentSchema = z
  .object({
    vacancyId: z.string().uuid(),
    resumeId: z.string().uuid(),
    matchResultId: z.string().uuid(),
    generationMode: DocumentGenerationModeSchema,
    userClaimIds: z.array(z.string().uuid()).max(100).optional(),
  })
  .strict();
export type GenerateResumeDocumentDto = z.infer<typeof GenerateResumeDocumentSchema>;

/** Request body for POST /documents/generate/cover-letter (same inputs as the resume generator). */
export const GenerateCoverLetterDocumentSchema = GenerateResumeDocumentSchema;
export type GenerateCoverLetterDocumentDto = z.infer<typeof GenerateCoverLetterDocumentSchema>;

/**
 * Manual claim creation. Only the user's own claims can be created here, so the
 * provenance is restricted to the two user-owned values and the server forces
 * source = USER_INPUT (never GENERATOR). VERIFIED / INFERRED_FROM_VERIFIED and the
 * learning/aspirational provenances are not creatable through this endpoint.
 */
export const CreateUserClaimSchema = z
  .object({
    text: z.string().min(3).max(2000),
    provenance: z.enum(['USER_PROVIDED', 'USER_PROVIDED_UNVERIFIED']),
    requirementId: z.string().min(1).max(200).nullish(),
    vacancyId: z.string().uuid().nullish(),
    matchResultId: z.string().uuid().nullish(),
  })
  .strict();
export type CreateUserClaimDto = z.infer<typeof CreateUserClaimSchema>;

export interface UserClaimDto {
  id: string;
  text: string;
  provenance: ClaimProvenance;
  source: ClaimSource;
  evidenceFactIds: string[];
  requirementId: string | null;
  vacancyId: string | null;
  matchResultId: string | null;
  createdAt: string;
}

export interface DocumentVersionSummaryDto {
  id: string;
  version: number;
  status: DocumentVersionStatus;
  verificationStatus: VerificationStatus;
  unverifiedClaimCount: number;
  createdAt: string;
}

export interface DocumentDto {
  id: string;
  type: DocumentType;
  vacancyId: string | null;
  matchResultId: string | null;
  generationMode: DocumentGenerationMode;
  currentVersionId: string | null;
  approvedVersionId: string | null;
  versions: DocumentVersionSummaryDto[];
  createdAt: string;
}

export interface DocumentVersionDto {
  id: string;
  seriesId: string;
  type: DocumentType;
  version: number;
  status: DocumentVersionStatus;
  verificationStatus: VerificationStatus;
  content: unknown;
  sourceSnapshot: unknown;
  contentHash: string;
  snapshotHash: string;
  unverifiedClaimCount: number;
  unverifiedClaims: unknown | null;
  templateKey: string;
  templateVersion: string;
  renderParams: unknown | null;
  fileKey: string | null;
  createdAt: string;
}

// PDF is intentionally deferred (no browser/LibreOffice infra in this stage).
export const RENDER_FORMATS = ['HTML', 'DOCX'] as const;
export type RenderFormat = (typeof RENDER_FORMATS)[number];

/** Request body for POST /documents/versions/:versionId/render. */
export const RenderDocumentSchema = z
  .object({
    format: z.enum(RENDER_FORMATS),
    templateKey: z.string().min(1).max(100).optional(),
    templateVersion: z.string().min(1).max(50).optional(),
  })
  .strict();
export type RenderDocumentDto = z.infer<typeof RenderDocumentSchema>;

export interface RenderDocumentResponseDto {
  versionId: string;
  format: RenderFormat;
  fileKey: string;
  downloadUrl: string;
  expiresAt: string;
  reviewRequired: boolean;
}

export interface DocumentDownloadDto {
  versionId: string;
  format: RenderFormat;
  fileKey: string;
  downloadUrl: string;
  expiresAt: string;
}
