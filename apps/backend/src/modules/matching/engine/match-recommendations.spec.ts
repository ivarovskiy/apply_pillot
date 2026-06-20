import {
  canUseClaimInApplication,
  type MatchRecommendation,
  type ParsedResumeContent,
  type VacancyNormalizedV1,
} from '@applypilot/shared-types';
import { analyzeMatch } from './match-engine';

function makeParsed(): ParsedResumeContent {
  return {
    schemaVersion: 1,
    source: 'stub',
    candidate: { name: null, email: null, phone: null, location: null, links: [] },
    summary: null,
    skills: [{ name: 'TypeScript', category: null, level: null }],
    experience: [],
    education: [],
    certifications: [],
    facts: [
      { id: 'f1', type: 'TEXT', text: 'Built apps with TypeScript', confidence: 1, source: 'stub' },
    ],
  };
}

function makeVacancy(requirements: VacancyNormalizedV1['requirements']): VacancyNormalizedV1 {
  return {
    schemaVersion: 1,
    source: 'stub',
    title: 'Engineer',
    company: null,
    location: null,
    requirements,
    responsibilities: [],
    benefits: [],
    seniority: null,
    employmentType: null,
    remotePolicy: null,
  };
}

const FULLY_COVERED = {
  id: 'r-ts',
  type: 'SKILL' as const,
  text: 'TypeScript',
  mustHave: false,
  weight: 0.5,
  keywords: ['typescript'],
};
const MISSING_MUST_HAVE = {
  id: 'r-k8s',
  type: 'SKILL' as const,
  text: 'Kubernetes',
  mustHave: true,
  weight: 0.8,
  keywords: ['kubernetes'],
};
const PARTIAL = {
  id: 'r-partial',
  type: 'SKILL' as const,
  text: 'TypeScript and GraphQL',
  mustHave: false,
  weight: 0.5,
  keywords: ['typescript', 'graphql'],
};
const OPTIONAL_MISSING = {
  id: 'r-aws',
  type: 'CERTIFICATION' as const,
  text: 'AWS certification',
  mustHave: false,
  weight: 0.4,
  keywords: ['aws'],
};

const byType = (recs: MatchRecommendation[], type: MatchRecommendation['type']) =>
  recs.find((r) => r.type === type);

describe('analyzeMatch recommendations', () => {
  it('produces a HIGH ADD_EVIDENCE (NEEDS_USER_EVIDENCE) recommendation for a missing must-have', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([MISSING_MUST_HAVE]));
    const rec = byType(analysis.recommendations, 'ADD_EVIDENCE');
    expect(rec?.priority).toBe('HIGH');
    expect(rec?.claimPolicy).toBe('NEEDS_USER_EVIDENCE');
    expect(rec?.requirementId).toBe('r-k8s');
    expect(rec?.missingKeywords).toEqual(['kubernetes']);
    expect(rec?.matchedKeywords).toEqual([]);
  });

  it('adds LEARNING_ONLY coaching (build project + interview prep) for a missing must-have', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([MISSING_MUST_HAVE]));
    const build = byType(analysis.recommendations, 'BUILD_PORTFOLIO_PROJECT');
    const prep = byType(analysis.recommendations, 'PREPARE_FOR_INTERVIEW');
    expect(build?.claimPolicy).toBe('LEARNING_ONLY');
    expect(prep?.claimPolicy).toBe('LEARNING_ONLY');
    // coaching points at creating REAL evidence, never fabrication
    expect(build?.text.toLowerCase()).toContain('real');
  });

  it('uses LEARN_SKILL coaching for a missing certification/education/language', () => {
    const { analysis } = analyzeMatch(
      makeParsed(),
      makeVacancy([{ ...MISSING_MUST_HAVE, id: 'r-cert', type: 'CERTIFICATION' }]),
    );
    expect(byType(analysis.recommendations, 'LEARN_SKILL')?.claimPolicy).toBe('LEARNING_ONLY');
    expect(byType(analysis.recommendations, 'BUILD_PORTFOLIO_PROJECT')).toBeUndefined();
  });

  it('produces a MEDIUM STRENGTHEN_EVIDENCE recommendation for weak partial coverage', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([PARTIAL]));
    const rec = byType(analysis.recommendations, 'STRENGTHEN_EVIDENCE');
    expect(rec?.priority).toBe('MEDIUM');
    expect(rec?.claimPolicy).toBe('NEEDS_USER_EVIDENCE');
    expect(rec?.matchedKeywords).toEqual(['typescript']);
    expect(rec?.missingKeywords).toEqual(['graphql']);
  });

  it('produces LOW coaching + OPTIONAL_IMPROVEMENT for an optional missing requirement', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([OPTIONAL_MISSING]));
    const recs = analysis.recommendations;
    expect(recs.every((r) => r.priority === 'LOW')).toBe(true);
    expect(byType(recs, 'OPTIONAL_IMPROVEMENT')?.claimPolicy).toBe('NEEDS_USER_EVIDENCE');
    expect(byType(recs, 'LEARN_SKILL')?.claimPolicy).toBe('LEARNING_ONLY');
  });

  it('does not recommend anything for a fully covered requirement', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([FULLY_COVERED]));
    expect(analysis.recommendations).toHaveLength(0);
  });

  it('never marks an engine recommendation as usable in a final application document', () => {
    const vacancy = makeVacancy([OPTIONAL_MISSING, MISSING_MUST_HAVE, PARTIAL]);
    const { analysis } = analyzeMatch(makeParsed(), vacancy);
    expect(analysis.recommendations.length).toBeGreaterThan(0);
    for (const rec of analysis.recommendations) {
      expect(rec.claimPolicy).not.toBe('CAN_USE_IN_APPLICATION');
      expect(canUseClaimInApplication(rec.claimPolicy)).toBe(false);
    }
  });

  it('orders recommendations by non-decreasing priority with stable, sequential ids', () => {
    const vacancy = makeVacancy([FULLY_COVERED, OPTIONAL_MISSING, MISSING_MUST_HAVE, PARTIAL]);
    const first = analyzeMatch(makeParsed(), vacancy).analysis.recommendations;
    const second = analyzeMatch(makeParsed(), vacancy).analysis.recommendations;
    const ranks = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
    const priorities = first.map((r) => ranks[r.priority]);
    expect(priorities).toEqual([...priorities].sort((a, b) => a - b)); // non-decreasing
    expect(first.map((r) => r.id)).toEqual(first.map((_, i) => `rec-${i + 1}`));
    expect(first).toEqual(second);
  });

  it('includes a subScore only for requirement types present in the vacancy', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([FULLY_COVERED, OPTIONAL_MISSING]));
    expect(Object.keys(analysis.subScores).sort()).toEqual(['certification', 'skill']);
    expect(analysis.subScores.skill).toBe(1);
    expect(analysis.subScores.certification).toBe(0);
  });
});
