import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import type {
  DocumentContentResumeV1,
  MatchAnalysisV1,
  ParsedResumeContent,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';
import { ClaimPolicyGate } from './claim-policy.gate';
import { ResumeDocumentGeneratorStub } from './resume-document-generator.stub';

const generator = new ResumeDocumentGeneratorStub(new ClaimPolicyGate());

const validator = (() => {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry.get<DocumentContentResumeV1>('document-content-resume', 1);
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
      text: 'Built services with TypeScript and React',
      confidence: 1,
      source: 'stub',
    },
    { id: 'f2', type: 'TEXT', text: 'Led a PostgreSQL migration', confidence: 1, source: 'stub' },
    {
      id: 'f3',
      type: 'TEXT',
      text: 'BSc Computer Science, university degree',
      confidence: 1,
      source: 'stub',
    },
  ],
};

const normalized: VacancyNormalizedV1 = {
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
    {
      id: 'r2',
      type: 'SKILL',
      text: 'PostgreSQL',
      mustHave: false,
      weight: 0.5,
      keywords: ['postgresql'],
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
  missing: [],
  subScores: {},
  recommendations: [],
};

function userClaim(overrides: Partial<UserClaim>): UserClaim {
  return {
    id: 'uc-1',
    userId: 'user-1',
    text: 'I mentored junior engineers',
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

const provided = userClaim({
  id: 'uc-prov',
  provenance: 'USER_PROVIDED',
  text: 'I mentored juniors',
});
const unverified = userClaim({
  id: 'uc-unver',
  provenance: 'USER_PROVIDED_UNVERIFIED',
  text: 'Hands-on Docker in personal projects',
});

const allClaimIds = (content: DocumentContentResumeV1) => new Set(content.claims.map((c) => c.id));

describe('ResumeDocumentGeneratorStub', () => {
  it('produces deterministic, schema-valid content', () => {
    const a = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const b = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    expect(a).toEqual(b);
    expect(validator.safeParse(a).ok).toBe(true);
  });

  it('every section item references existing claim ids', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const ids = allClaimIds(content);
    const itemClaimIds = content.sections.flatMap((s) => s.items.flatMap((i) => i.claimIds));
    expect(itemClaimIds.length).toBeGreaterThan(0);
    for (const id of itemClaimIds) expect(ids.has(id)).toBe(true);
  });

  it('AGGRESSIVE_GROUNDED includes user-provided but excludes USER_PROVIDED_UNVERIFIED; stays submittable', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided, unverified],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const provs = content.claims.map((c) => c.provenance);
    expect(provs).toContain('USER_PROVIDED');
    expect(provs).not.toContain('USER_PROVIDED_UNVERIFIED');
    expect(content.submittable).toBe(true);
    expect(content.claims.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION')).toBe(true);
  });

  it('preserves user-claim provenance and links userClaimId', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    const claim = content.claims.find((c) => c.userClaimId === 'uc-prov');
    expect(claim?.provenance).toBe('USER_PROVIDED');
    expect(claim?.source).toBe('USER_INPUT');
  });

  it('USER_CONTROLLED_UNVERIFIED admits the manual unverified claim and is not submittable', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [unverified],
      mode: 'USER_CONTROLLED_UNVERIFIED',
    });
    const claim = content.claims.find((c) => c.userClaimId === 'uc-unver');
    expect(claim?.provenance).toBe('USER_PROVIDED_UNVERIFIED');
    expect(claim?.claimPolicy).toBe('NEEDS_USER_EVIDENCE');
    expect(content.submittable).toBe(false);
    expect(validator.safeParse(content).ok).toBe(true);
  });

  it('ASPIRATIONAL_DRAFT is never submittable', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [],
      mode: 'ASPIRATIONAL_DRAFT',
    });
    expect(content.submittable).toBe(false);
  });

  it('contains no LEARNING_ONLY or ASPIRATIONAL_ONLY claim in a submittable document', () => {
    const content = generator.generate({
      parsed,
      normalized,
      analysis,
      userClaims: [provided],
      mode: 'AGGRESSIVE_GROUNDED',
    });
    if (content.submittable) {
      expect(
        content.claims.every(
          (c) => c.claimPolicy !== 'LEARNING_ONLY' && c.claimPolicy !== 'ASPIRATIONAL_ONLY',
        ),
      ).toBe(true);
    }
  });
});
