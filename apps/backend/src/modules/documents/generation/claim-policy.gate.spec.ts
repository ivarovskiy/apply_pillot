import type { DocumentClaim } from '@applypilot/shared-types';
import { ClaimPolicyGate } from './claim-policy.gate';

const gate = new ClaimPolicyGate();

const verified: DocumentClaim = {
  id: 'v',
  provenance: 'VERIFIED',
  source: 'RESUME_EXTRACTION',
  text: 'Built X',
  requirementId: null,
  evidenceFactIds: ['f1'],
};
const userProvided: DocumentClaim = {
  id: 'up',
  provenance: 'USER_PROVIDED',
  source: 'USER_INPUT',
  text: 'I led Y',
  requirementId: null,
  evidenceFactIds: [],
};
const userUnverified: DocumentClaim = {
  id: 'uu',
  provenance: 'USER_PROVIDED_UNVERIFIED',
  source: 'USER_INPUT',
  text: 'Familiar with Z',
  requirementId: null,
  evidenceFactIds: [],
};
// A generator-minted "unverified" claim is internally inconsistent and must never pass.
const generatorUnverified: DocumentClaim = {
  id: 'gu',
  provenance: 'USER_PROVIDED_UNVERIFIED',
  source: 'GENERATOR',
  text: 'Invented experience',
  requirementId: null,
  evidenceFactIds: [],
};

const admitted = (claims: DocumentClaim[], mode: Parameters<ClaimPolicyGate['admit']>[1]) =>
  gate.admit(claims, mode).allowed.map((c) => c.id);

describe('ClaimPolicyGate', () => {
  it('STRICT_VERIFIED admits verified, blocks user-provided and unverified', () => {
    expect(admitted([verified, userProvided, userUnverified], 'STRICT_VERIFIED')).toEqual(['v']);
  });

  it('AGGRESSIVE_GROUNDED admits verified + user-provided, blocks USER_PROVIDED_UNVERIFIED', () => {
    expect(admitted([verified, userProvided, userUnverified], 'AGGRESSIVE_GROUNDED')).toEqual([
      'v',
      'up',
    ]);
  });

  it('USER_CONTROLLED_UNVERIFIED admits manual user unverified claims', () => {
    expect(admitted([verified, userUnverified], 'USER_CONTROLLED_UNVERIFIED')).toEqual(['v', 'uu']);
  });

  it('USER_CONTROLLED_UNVERIFIED never admits a generator-created unverified claim', () => {
    const { allowed, blocked } = gate.admit([generatorUnverified], 'USER_CONTROLLED_UNVERIFIED');
    expect(allowed).toHaveLength(0);
    expect(blocked[0]?.reason).toBe('INCONSISTENT_PROVENANCE');
  });
});
