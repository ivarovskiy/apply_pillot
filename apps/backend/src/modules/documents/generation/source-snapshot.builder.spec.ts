import type {
  MatchAnalysisV1,
  ParsedResumeContent,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';
import { SourceSnapshotBuilder, type SourceSnapshotInput } from './source-snapshot.builder';

const builder = new SourceSnapshotBuilder();

const parsedContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: null, email: null, phone: null, location: null, links: [] },
  summary: null,
  skills: [],
  experience: [],
  education: [],
  certifications: [],
  facts: [{ id: 'f1', type: 'TEXT', text: 'TypeScript', confidence: 1, source: 'stub' }],
} as ParsedResumeContent;

const normalized = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Engineer',
  company: null,
  location: null,
  requirements: [
    {
      id: 'r1',
      type: 'SKILL',
      text: 'TypeScript',
      mustHave: true,
      weight: 0.8,
      keywords: ['typescript'],
    },
  ],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
} as VacancyNormalizedV1;

const analysis = {
  schemaVersion: 1,
  requirements: [],
  covered: [],
  missing: [],
  subScores: {},
  recommendations: [],
} as MatchAnalysisV1;

const claim = {
  id: 'uc-1',
  text: 'I deployed Docker',
  provenance: 'USER_PROVIDED_UNVERIFIED',
  source: 'USER_INPUT',
  evidenceFactIds: [],
  requirementId: null,
} as unknown as UserClaim;

const base: SourceSnapshotInput = {
  userId: 'user-1',
  resumeId: 'res-1',
  vacancyId: 'vac-1',
  matchResultId: 'match-1',
  generationMode: 'AGGRESSIVE_GROUNDED',
  profile: null,
  parsedContent,
  normalized,
  matchAnalysis: analysis,
  userClaims: [claim],
};

describe('SourceSnapshotBuilder', () => {
  it('is deterministic across calls (snapshotHash excludes createdAt)', () => {
    const a = builder.build(base);
    const b = builder.build({ ...base });
    expect(a.snapshotHash).toBe(b.snapshotHash);
    expect(a.snapshotHash).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it('records createdAt in the snapshot but not in the hash input', () => {
    const built = builder.build(base);
    expect(built.snapshot.createdAt).toBeDefined();
    expect(built.snapshot).not.toHaveProperty('snapshotHash');
  });

  it('changes the hash when an input changes', () => {
    const baseHash = builder.build(base).snapshotHash;
    const changedClaim = { ...claim, text: 'Different claim text' } as UserClaim;
    expect(builder.build({ ...base, userClaims: [changedClaim] }).snapshotHash).not.toBe(baseHash);
    expect(builder.build({ ...base, generationMode: 'STRICT_VERIFIED' }).snapshotHash).not.toBe(
      baseHash,
    );
  });
});
