import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import type {
  DocumentContentCoverLetterV1,
  MatchAnalysisV1,
  ParsedResumeContent,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';
import { ClaimPolicyGate } from './claim-policy.gate';
import { CoverLetterGeneratorStub } from './cover-letter-generator.stub';

const generator = new CoverLetterGeneratorStub(new ClaimPolicyGate());

const validator = (() => {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry.get<DocumentContentCoverLetterV1>('document-content-cover-letter', 1);
})();

const parsed: ParsedResumeContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: 'Jane', email: null, phone: null, location: null, links: [] },
  summary: 'Senior backend engineer',
  skills: [],
  experience: [],
  education: [],
  certifications: [],
  facts: [
    {
      id: 'f1',
      type: 'TEXT',
      text: 'Built services with TypeScript',
      confidence: 1,
      source: 'stub',
    },
    { id: 'f2', type: 'TEXT', text: 'Led a PostgreSQL migration', confidence: 1, source: 'stub' },
  ],
};

const normalized: VacancyNormalizedV1 = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Senior Engineer',
  company: 'Acme',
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
    {
      id: 'r2',
      type: 'SKILL',
      text: 'Kubernetes',
      mustHave: true,
      weight: 0.8,
      keywords: ['kubernetes'],
    },
  ],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};

const analysis: MatchAnalysisV1 = {
  schemaVersion: 1,
  requirements: [],
  covered: [{ requirementId: 'r1', evidenceFactIds: ['f1'], strength: 1 }],
  missing: [{ requirementId: 'r2', text: 'Kubernetes' }],
  subScores: {},
  recommendations: [],
};

function userClaim(overrides: Partial<UserClaim>): UserClaim {
  return {
    id: 'uc-1',
    userId: 'user-1',
    text: 'I mentored juniors',
    provenance: 'USER_PROVIDED',
    source: 'USER_INPUT',
    evidenceFactIds: [],
    requirementId: null,
    vacancyId: null,
    matchResultId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  } as UserClaim;
}

describe('CoverLetterGeneratorStub', () => {
  it('produces deterministic, schema-valid content with recipient + paragraphs', () => {
    const a = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const b = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    expect(a).toEqual(b);
    expect(validator.safeParse(a).ok).toBe(true);
    expect(a.recipient).toEqual({ company: 'Acme', role: 'Senior Engineer' });
    expect(a.paragraphs.map((p) => p.id)).toEqual(['opening', 'fit', 'closing']);
  });

  it('every paragraph claimId references an existing evidence-backed claim', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const ids = new Set(content.claims.map((c) => c.id));
    for (const p of content.paragraphs) for (const id of p.claimIds) expect(ids.has(id)).toBe(true);
    expect(content.claims.length).toBeGreaterThan(0);
    expect(
      content.claims.every((c) => c.evidenceFactIds.length > 0 || c.userClaimId !== null),
    ).toBe(true);
  });

  it('does not turn a missing requirement (Kubernetes) into a factual claim', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    expect(content.claims.some((c) => /kubernetes/i.test(c.text))).toBe(false);
  });

  it('AGGRESSIVE_GROUNDED stays submittable with only application-usable claims', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [
        userClaim({ id: 'uc-unver', provenance: 'USER_PROVIDED_UNVERIFIED', text: 'Docker hobby' }),
      ],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    expect(content.submittable).toBe(true);
    expect(content.claims.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION')).toBe(true);
    expect(content.claims.some((c) => c.provenance === 'USER_PROVIDED_UNVERIFIED')).toBe(false);
  });

  it('USER_CONTROLLED_UNVERIFIED admits the manual unverified claim and is not submittable', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [
        userClaim({ id: 'uc-unver', provenance: 'USER_PROVIDED_UNVERIFIED', text: 'Docker hobby' }),
      ],
      mode: 'USER_CONTROLLED_UNVERIFIED',
    });
    const claim = content.claims.find((c) => c.userClaimId === 'uc-unver');
    expect(claim?.provenance).toBe('USER_PROVIDED_UNVERIFIED');
    expect(claim?.source).toBe('USER_INPUT');
    expect(content.submittable).toBe(false);
    expect(validator.safeParse(content).ok).toBe(true);
  });

  it('rejects content whose paragraph references an unknown claim', () => {
    const good = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const broken = {
      ...good,
      paragraphs: [...good.paragraphs, { id: 'bad', text: 'x', claimIds: ['nope'] }],
    };
    expect(validator.safeParse(broken).ok).toBe(false);
  });
});
