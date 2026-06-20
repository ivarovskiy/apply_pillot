import { z } from 'zod';
import {
  ClaimPolicySchema,
  ClaimProvenanceSchema,
  ClaimSourceSchema,
  DocumentGenerationModeSchema,
} from './document';

/**
 * A single factual claim inside a generated resume document. Every claim carries
 * its provenance, source and claim-policy so the document can never silently
 * present fiction as verified experience.
 *
 * Anti-fabrication invariants enforced here:
 *  - a claim must be evidence-backed (evidenceFactIds) OR originate from a user
 *    claim (userClaimId) — the generator cannot mint free-floating facts;
 *  - USER_PROVIDED_UNVERIFIED claims MUST reference a userClaimId (they can only
 *    come from the user's explicit manual input, never from the generator).
 */
export const ResumeDocumentClaimSchema = z
  .object({
    id: z.string(),
    text: z.string(),
    provenance: ClaimProvenanceSchema,
    source: ClaimSourceSchema,
    claimPolicy: ClaimPolicySchema,
    evidenceFactIds: z.array(z.string()),
    userClaimId: z.string().nullable(),
    requirementId: z.string().nullable(),
  })
  .superRefine((claim, ctx) => {
    if (claim.evidenceFactIds.length === 0 && claim.userClaimId === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'claim must be evidence-backed or originate from a user claim',
      });
    }
    if (claim.provenance === 'USER_PROVIDED_UNVERIFIED' && claim.userClaimId === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'USER_PROVIDED_UNVERIFIED claims must reference a userClaimId',
      });
    }
  });
export type ResumeDocumentClaim = z.infer<typeof ResumeDocumentClaimSchema>;

export const ResumeDocumentItemSchema = z.object({
  id: z.string(),
  text: z.string(),
  claimIds: z.array(z.string()).min(1),
});

export const ResumeDocumentSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  items: z.array(ResumeDocumentItemSchema),
});

export const DocumentContentResumeV1Schema = z
  .object({
    schemaVersion: z.literal(1),
    type: z.literal('RESUME'),
    generationMode: DocumentGenerationModeSchema,
    submittable: z.boolean(),
    sections: z.array(ResumeDocumentSectionSchema),
    claims: z.array(ResumeDocumentClaimSchema),
  })
  .superRefine((content, ctx) => {
    const ids = new Set(content.claims.map((c) => c.id));
    for (const section of content.sections) {
      for (const item of section.items) {
        for (const claimId of item.claimIds) {
          if (!ids.has(claimId)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `item ${item.id} references unknown claim ${claimId}`,
            });
          }
        }
      }
    }
    // A submittable document may only contain application-usable claims.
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
export type DocumentContentResumeV1 = z.infer<typeof DocumentContentResumeV1Schema>;

export interface UnverifiedClaimRef {
  claimId: string;
  provenance: string;
  text: string;
}
