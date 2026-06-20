import { z } from 'zod';

export const DocumentType = z.enum(['RESUME', 'COVER_LETTER']);
export type DocumentType = z.infer<typeof DocumentType>;

export const DocumentVersionStatus = z.enum([
  'GENERATED',
  'VERIFYING',
  'DRAFT',
  'APPROVED',
  'NEEDS_REVIEW',
]);
export type DocumentVersionStatus = z.infer<typeof DocumentVersionStatus>;

export const VerificationStatus = z.enum(['PENDING', 'VERIFIED', 'FAILED']);
export type VerificationStatus = z.infer<typeof VerificationStatus>;
