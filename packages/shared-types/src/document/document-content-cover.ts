import { z } from 'zod';
import { DocumentGenerationModeSchema } from './document';
import { ResumeDocumentClaimSchema } from './document-content';

/**
 * document-content-cover-letter@v1 — deterministic/AI cover letter content. It uses
 * the same anti-fabrication claim shape as the resume document: every factual
 * paragraph references claimIds, every claim carries provenance, and a submittable
 * cover letter may only contain application-usable claims.
 */
export const CoverLetterRecipientSchema = z.object({
  company: z.string().nullable(),
  role: z.string().nullable(),
});

export const CoverLetterParagraphSchema = z.object({
  id: z.string(),
  text: z.string(),
  // May be empty for non-factual boilerplate (e.g. greeting/closing).
  claimIds: z.array(z.string()),
});

export const DocumentContentCoverLetterV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    type: z.literal('COVER_LETTER'),
    generationMode: DocumentGenerationModeSchema,
    submittable: z.boolean(),
    recipient: CoverLetterRecipientSchema,
    paragraphs: z.array(CoverLetterParagraphSchema),
    claims: z.array(ResumeDocumentClaimSchema),
  })
  .superRefine((content, ctx) => {
    const ids = new Set(content.claims.map((c) => c.id));
    for (const paragraph of content.paragraphs) {
      for (const claimId of paragraph.claimIds) {
        if (!ids.has(claimId)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `paragraph ${paragraph.id} references unknown claim ${claimId}`,
          });
        }
      }
    }
    if (
      content.submittable &&
      content.claims.some((c) => c.claimPolicy !== 'CAN_USE_IN_APPLICATION')
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'submittable content cannot contain non-application claims',
      });
    }
  });
export type DocumentContentCoverLetterV1 = z.infer<typeof DocumentContentCoverLetterV1Schema>;
