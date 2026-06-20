import { Injectable } from '@nestjs/common';
import {
  type DocumentClaim,
  type DocumentGenerationMode,
  isClaimAllowedInMode,
  isClaimConsistent,
} from '@applypilot/shared-types';

export type BlockReason = 'INCONSISTENT_PROVENANCE' | 'PROVENANCE_NOT_ALLOWED_IN_MODE';
export interface GateResult<T> {
  allowed: T[];
  blocked: Array<{ claim: T; reason: BlockReason }>;
}

/**
 * The document-side anti-fabrication gate. A candidate claim is admitted only when
 * its declared provenance is internally consistent with its source/evidence AND that
 * provenance is permitted for the chosen generation mode. This is the single barrier
 * that stops LEARNING/PORTFOLIO/ASPIRATIONAL or generator-minted unverified claims
 * from entering a submittable document.
 */
@Injectable()
export class ClaimPolicyGate {
  admit<T extends DocumentClaim>(claims: T[], mode: DocumentGenerationMode): GateResult<T> {
    const allowed: T[] = [];
    const blocked: Array<{ claim: T; reason: BlockReason }> = [];
    for (const claim of claims) {
      if (!isClaimConsistent(claim)) {
        blocked.push({ claim, reason: 'INCONSISTENT_PROVENANCE' });
      } else if (!isClaimAllowedInMode(claim, mode)) {
        blocked.push({ claim, reason: 'PROVENANCE_NOT_ALLOWED_IN_MODE' });
      } else {
        allowed.push(claim);
      }
    }
    return { allowed, blocked };
  }
}
