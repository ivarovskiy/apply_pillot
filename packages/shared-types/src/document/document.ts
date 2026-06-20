import { z } from 'zod';

/**
 * Provenance of a single claim that may appear in a generated document.
 * This is an anti-fabrication ledger: every claim records where it came from and
 * how strongly it is backed, so the generator can never silently present fiction
 * as verified experience.
 */
export const CLAIM_PROVENANCES = [
  'VERIFIED', // extracted from uploaded resume/profile, backed by evidence
  'USER_PROVIDED', // manually entered by the user, treated as their own fact
  'USER_PROVIDED_UNVERIFIED', // manually entered by the user, not backed by evidence
  'INFERRED_FROM_VERIFIED', // safe wording derived from verified / user-provided facts
  'LEARNING_TARGET', // a skill the user should learn (coaching, not a resume claim)
  'PORTFOLIO_SUGGESTION', // a project the user could build to create real evidence
  'ASPIRATIONAL_ONLY', // draft-only future-state content
] as const;
export type ClaimProvenance = (typeof CLAIM_PROVENANCES)[number];

/**
 * Who actually produced the claim text. The generator (AI) may only ever reword
 * grounded facts or emit clearly-marked coaching/aspirational drafts — it can never
 * mint VERIFIED, USER_PROVIDED, or USER_PROVIDED_UNVERIFIED claims out of nothing.
 */
export const CLAIM_SOURCES = ['RESUME_EXTRACTION', 'PROFILE', 'USER_INPUT', 'GENERATOR'] as const;
export type ClaimSource = (typeof CLAIM_SOURCES)[number];

export const DOCUMENT_GENERATION_MODES = [
  'STRICT_VERIFIED',
  'AGGRESSIVE_GROUNDED',
  'USER_CONTROLLED_UNVERIFIED',
  'ASPIRATIONAL_DRAFT',
] as const;
export type DocumentGenerationMode = (typeof DOCUMENT_GENERATION_MODES)[number];

export const ClaimProvenanceSchema = z.enum(CLAIM_PROVENANCES);
export const ClaimSourceSchema = z.enum(CLAIM_SOURCES);
export const DocumentGenerationModeSchema = z.enum(DOCUMENT_GENERATION_MODES);

/**
 * Whether a claim may appear in a final, submitted application document. Mirrors the
 * recommendation claim-policy gate: only CAN_USE_IN_APPLICATION is submittable as-is.
 */
export const CLAIM_POLICIES = [
  'CAN_USE_IN_APPLICATION',
  'NEEDS_USER_EVIDENCE',
  'LEARNING_ONLY',
  'ASPIRATIONAL_ONLY',
] as const;
export type ClaimPolicy = (typeof CLAIM_POLICIES)[number];
export const ClaimPolicySchema = z.enum(CLAIM_POLICIES);

/** Deterministic provenance → claim-policy mapping (the document-side anti-fabrication gate). */
export function claimPolicyForProvenance(provenance: ClaimProvenance): ClaimPolicy {
  switch (provenance) {
    case 'VERIFIED':
    case 'USER_PROVIDED':
    case 'INFERRED_FROM_VERIFIED':
      return 'CAN_USE_IN_APPLICATION';
    case 'USER_PROVIDED_UNVERIFIED':
      return 'NEEDS_USER_EVIDENCE';
    case 'LEARNING_TARGET':
    case 'PORTFOLIO_SUGGESTION':
      return 'LEARNING_ONLY';
    case 'ASPIRATIONAL_ONLY':
      return 'ASPIRATIONAL_ONLY';
  }
}

export function claimPolicyIsSubmittable(policy: ClaimPolicy): boolean {
  return policy === 'CAN_USE_IN_APPLICATION';
}

export const DocumentClaimSchema = z.object({
  id: z.string(),
  provenance: ClaimProvenanceSchema,
  source: ClaimSourceSchema,
  text: z.string(),
  requirementId: z.string().nullable(),
  evidenceFactIds: z.array(z.string()),
});
export type DocumentClaim = z.infer<typeof DocumentClaimSchema>;

/** Provenance values each mode is permitted to include. */
export const MODE_ALLOWED_PROVENANCE: Record<DocumentGenerationMode, ClaimProvenance[]> = {
  STRICT_VERIFIED: ['VERIFIED', 'INFERRED_FROM_VERIFIED'],
  AGGRESSIVE_GROUNDED: ['VERIFIED', 'USER_PROVIDED', 'INFERRED_FROM_VERIFIED'],
  USER_CONTROLLED_UNVERIFIED: [
    'VERIFIED',
    'USER_PROVIDED',
    'INFERRED_FROM_VERIFIED',
    'USER_PROVIDED_UNVERIFIED',
  ],
  ASPIRATIONAL_DRAFT: [...CLAIM_PROVENANCES],
};

/** ASPIRATIONAL_DRAFT is planning-only and never a submittable document. */
export const MODE_SUBMITTABLE: Record<DocumentGenerationMode, boolean> = {
  STRICT_VERIFIED: true,
  AGGRESSIVE_GROUNDED: true,
  USER_CONTROLLED_UNVERIFIED: true,
  ASPIRATIONAL_DRAFT: false,
};

export function isSubmittableMode(mode: DocumentGenerationMode): boolean {
  return MODE_SUBMITTABLE[mode];
}

/**
 * Provenance/source consistency — the core anti-fabrication invariant. A claim is
 * inconsistent (and therefore never allowed in any mode) when its declared
 * provenance does not match a legitimate origin:
 *
 *  - VERIFIED                 → must come from extraction/profile AND have evidence.
 *  - USER_PROVIDED            → must come from the user (or their profile).
 *  - USER_PROVIDED_UNVERIFIED → must be the user's explicit manual input, never the AI.
 *  - INFERRED_FROM_VERIFIED   → must be grounded in real evidence (safe inference).
 *  - LEARNING/PORTFOLIO/ASPIRATIONAL → coaching/draft only (generator or user), never
 *                               extraction-sourced and never carrying evidence ids.
 *
 * In particular a GENERATOR (AI) source can only ever be a safe inference or a clearly
 * labelled learning/portfolio/aspirational draft — it can never become a factual claim.
 */
export function isClaimConsistent(claim: DocumentClaim): boolean {
  const hasEvidence = claim.evidenceFactIds.length > 0;
  switch (claim.provenance) {
    case 'VERIFIED':
      return (claim.source === 'RESUME_EXTRACTION' || claim.source === 'PROFILE') && hasEvidence;
    case 'USER_PROVIDED':
      return claim.source === 'USER_INPUT' || claim.source === 'PROFILE';
    case 'USER_PROVIDED_UNVERIFIED':
      return claim.source === 'USER_INPUT';
    case 'INFERRED_FROM_VERIFIED':
      return (
        claim.source !== 'USER_INPUT' && hasEvidence // grounded in verified/user-provided facts
      );
    case 'LEARNING_TARGET':
    case 'PORTFOLIO_SUGGESTION':
    case 'ASPIRATIONAL_ONLY':
      return (claim.source === 'GENERATOR' || claim.source === 'USER_INPUT') && !hasEvidence;
    default:
      return false;
  }
}

export interface BlockedClaim {
  claim: DocumentClaim;
  reason: 'INCONSISTENT_PROVENANCE' | 'PROVENANCE_NOT_ALLOWED_IN_MODE';
}

/** A claim is admitted into a mode only if it is internally consistent AND its provenance is permitted. */
export function isClaimAllowedInMode(claim: DocumentClaim, mode: DocumentGenerationMode): boolean {
  return isClaimConsistent(claim) && MODE_ALLOWED_PROVENANCE[mode].includes(claim.provenance);
}

/** Partition claims for a mode, recording why each blocked claim was rejected. */
export function filterClaimsForMode(
  claims: DocumentClaim[],
  mode: DocumentGenerationMode,
): { allowed: DocumentClaim[]; blocked: BlockedClaim[] } {
  const allowed: DocumentClaim[] = [];
  const blocked: BlockedClaim[] = [];
  for (const claim of claims) {
    if (!isClaimConsistent(claim)) {
      blocked.push({ claim, reason: 'INCONSISTENT_PROVENANCE' });
    } else if (!MODE_ALLOWED_PROVENANCE[mode].includes(claim.provenance)) {
      blocked.push({ claim, reason: 'PROVENANCE_NOT_ALLOWED_IN_MODE' });
    } else {
      allowed.push(claim);
    }
  }
  return { allowed, blocked };
}

/** Count of user-entered unverified claims (drives the unverified-claim warning/approval gate). */
export function countUnverifiedClaims(claims: DocumentClaim[]): number {
  return claims.filter((c) => c.provenance === 'USER_PROVIDED_UNVERIFIED').length;
}
