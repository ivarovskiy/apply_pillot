import {
  type ClaimProvenance,
  type ClaimSource,
  type DocumentClaim,
  countUnverifiedClaims,
  filterClaimsForMode,
  isClaimAllowedInMode,
  isClaimConsistent,
  isSubmittableMode,
} from '@applypilot/shared-types';

let seq = 0;
function claim(
  provenance: ClaimProvenance,
  source: ClaimSource,
  overrides: Partial<DocumentClaim> = {},
): DocumentClaim {
  seq += 1;
  return {
    id: `c-${seq}`,
    provenance,
    source,
    text: `claim ${seq}`,
    requirementId: null,
    evidenceFactIds: [],
    ...overrides,
  };
}

const verified = () => claim('VERIFIED', 'RESUME_EXTRACTION', { evidenceFactIds: ['f1'] });
const inferred = () => claim('INFERRED_FROM_VERIFIED', 'GENERATOR', { evidenceFactIds: ['f1'] });
const userProvided = () => claim('USER_PROVIDED', 'USER_INPUT');
const userUnverified = () => claim('USER_PROVIDED_UNVERIFIED', 'USER_INPUT');
const aspirational = () => claim('ASPIRATIONAL_ONLY', 'GENERATOR');

describe('document claim provenance consistency', () => {
  it('accepts well-formed claims for each provenance', () => {
    expect(isClaimConsistent(verified())).toBe(true);
    expect(isClaimConsistent(inferred())).toBe(true);
    expect(isClaimConsistent(userProvided())).toBe(true);
    expect(isClaimConsistent(userUnverified())).toBe(true);
    expect(isClaimConsistent(aspirational())).toBe(true);
  });

  it('rejects VERIFIED without evidence', () => {
    expect(isClaimConsistent(claim('VERIFIED', 'RESUME_EXTRACTION'))).toBe(false);
  });

  it('rejects INFERRED_FROM_VERIFIED that is not grounded in evidence', () => {
    expect(isClaimConsistent(claim('INFERRED_FROM_VERIFIED', 'GENERATOR'))).toBe(false);
  });

  it('forbids the AI generator from minting verified or user facts', () => {
    expect(isClaimConsistent(claim('VERIFIED', 'GENERATOR', { evidenceFactIds: ['f1'] }))).toBe(
      false,
    );
    expect(isClaimConsistent(claim('USER_PROVIDED', 'GENERATOR'))).toBe(false);
    expect(isClaimConsistent(claim('USER_PROVIDED_UNVERIFIED', 'GENERATOR'))).toBe(false);
  });

  it('requires USER_PROVIDED_UNVERIFIED to be the user’s own manual input', () => {
    expect(isClaimConsistent(claim('USER_PROVIDED_UNVERIFIED', 'USER_INPUT'))).toBe(true);
    expect(isClaimConsistent(claim('USER_PROVIDED_UNVERIFIED', 'RESUME_EXTRACTION'))).toBe(false);
  });
});

describe('document mode gating', () => {
  it('STRICT_VERIFIED admits only verified + safe inferred', () => {
    expect(isClaimAllowedInMode(verified(), 'STRICT_VERIFIED')).toBe(true);
    expect(isClaimAllowedInMode(inferred(), 'STRICT_VERIFIED')).toBe(true);
    expect(isClaimAllowedInMode(userProvided(), 'STRICT_VERIFIED')).toBe(false);
    expect(isClaimAllowedInMode(userUnverified(), 'STRICT_VERIFIED')).toBe(false);
    expect(isClaimAllowedInMode(aspirational(), 'STRICT_VERIFIED')).toBe(false);
  });

  it('AGGRESSIVE_GROUNDED adds user-provided but still blocks unverified + aspirational', () => {
    expect(isClaimAllowedInMode(userProvided(), 'AGGRESSIVE_GROUNDED')).toBe(true);
    expect(isClaimAllowedInMode(userUnverified(), 'AGGRESSIVE_GROUNDED')).toBe(false);
    expect(isClaimAllowedInMode(aspirational(), 'AGGRESSIVE_GROUNDED')).toBe(false);
  });

  it('USER_CONTROLLED_UNVERIFIED admits user-entered unverified claims, never AI-sourced ones', () => {
    expect(isClaimAllowedInMode(userUnverified(), 'USER_CONTROLLED_UNVERIFIED')).toBe(true);
    // an AI-fabricated "unverified" claim is inconsistent → blocked even here
    const aiFabricated = claim('USER_PROVIDED_UNVERIFIED', 'GENERATOR');
    expect(isClaimAllowedInMode(aiFabricated, 'USER_CONTROLLED_UNVERIFIED')).toBe(false);
    expect(isClaimAllowedInMode(aspirational(), 'USER_CONTROLLED_UNVERIFIED')).toBe(false);
  });

  it('ASPIRATIONAL_DRAFT admits aspirational content but is not submittable', () => {
    expect(isClaimAllowedInMode(aspirational(), 'ASPIRATIONAL_DRAFT')).toBe(true);
    expect(isSubmittableMode('ASPIRATIONAL_DRAFT')).toBe(false);
    expect(isSubmittableMode('AGGRESSIVE_GROUNDED')).toBe(true);
  });

  it('partitions claims and records block reasons', () => {
    const claims = [verified(), userUnverified(), aspirational()];
    const { allowed, blocked } = filterClaimsForMode(claims, 'AGGRESSIVE_GROUNDED');
    expect(allowed).toHaveLength(1);
    expect(allowed[0]?.provenance).toBe('VERIFIED');
    expect(blocked.map((b) => b.reason)).toEqual([
      'PROVENANCE_NOT_ALLOWED_IN_MODE',
      'PROVENANCE_NOT_ALLOWED_IN_MODE',
    ]);
  });

  it('counts only user-entered unverified claims', () => {
    expect(
      countUnverifiedClaims([verified(), userUnverified(), userUnverified(), inferred()]),
    ).toBe(2);
  });
});
