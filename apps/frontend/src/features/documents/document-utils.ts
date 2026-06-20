import {
  type ClaimPolicy,
  type ClaimProvenance,
  DOCUMENT_GENERATION_MODES,
  type DocumentGenerationMode,
} from '@applypilot/shared-types';

export const GENERATION_MODES: readonly DocumentGenerationMode[] = DOCUMENT_GENERATION_MODES;

export function provenanceLabel(provenance: ClaimProvenance): string {
  switch (provenance) {
    case 'VERIFIED':
      return 'Verified';
    case 'USER_PROVIDED':
      return 'User-provided';
    case 'USER_PROVIDED_UNVERIFIED':
      return 'User-provided, unverified';
    case 'INFERRED_FROM_VERIFIED':
      return 'Inferred from verified evidence';
    case 'LEARNING_TARGET':
      return 'Learning target';
    case 'PORTFOLIO_SUGGESTION':
      return 'Portfolio suggestion';
    case 'ASPIRATIONAL_ONLY':
      return 'Aspirational only';
  }
}

export function claimPolicyLabel(policy: ClaimPolicy): string {
  switch (policy) {
    case 'CAN_USE_IN_APPLICATION':
      return 'Application-safe';
    case 'NEEDS_USER_EVIDENCE':
      return 'Needs your evidence';
    case 'LEARNING_ONLY':
      return 'Learning/coaching only';
    case 'ASPIRATIONAL_ONLY':
      return 'Aspirational draft only';
  }
}

/** A version is non-submittable when it isn't verified or its content is flagged non-submittable. */
export function isReviewRequired(verificationStatus: string, submittable: boolean): boolean {
  return verificationStatus !== 'VERIFIED' || !submittable;
}
