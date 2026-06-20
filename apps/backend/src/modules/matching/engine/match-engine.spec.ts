import type { ParsedResumeContent, VacancyNormalizedV1 } from '@applypilot/shared-types';
import { analyzeMatch } from './match-engine';

function makeParsed(overrides: Partial<ParsedResumeContent> = {}): ParsedResumeContent {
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
      {
        id: 'f1',
        type: 'TEXT',
        text: 'Built apps with TypeScript and React',
        confidence: 1,
        source: 'stub',
      },
      {
        id: 'f2',
        type: 'TEXT',
        text: 'Worked with PostgreSQL databases',
        confidence: 1,
        source: 'stub',
      },
    ],
    ...overrides,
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

const SKILL_MET = {
  id: 'r-ts',
  type: 'SKILL' as const,
  text: 'TypeScript',
  mustHave: false,
  weight: 0.5,
  keywords: ['typescript'],
};
const MUST_MET = {
  id: 'r-react',
  type: 'SKILL' as const,
  text: 'React',
  mustHave: true,
  weight: 0.8,
  keywords: ['react'],
};
const MUST_MISSING = {
  id: 'r-k8s',
  type: 'SKILL' as const,
  text: 'Kubernetes',
  mustHave: true,
  weight: 0.8,
  keywords: ['kubernetes'],
};
const OPTIONAL_MISSING = {
  id: 'r-k8s-opt',
  type: 'SKILL' as const,
  text: 'Kubernetes',
  mustHave: false,
  weight: 0.5,
  keywords: ['kubernetes'],
};

describe('analyzeMatch', () => {
  it('gives full coverage for an exact skill keyword match', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET]));
    const req = analysis.requirements[0];
    expect(req?.coverage).toBe(1);
    expect(req?.matchedKeywords).toContain('typescript');
  });

  it('attaches evidenceFactIds for covered requirements', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET]));
    expect(analysis.requirements[0]?.evidenceFactIds).toContain('f1');
    expect(analysis.covered).toHaveLength(1);
    expect(analysis.covered[0]?.evidenceFactIds).toContain('f1');
    expect(analysis.missing).toHaveLength(0);
  });

  it('reports coverage 0 and no evidence when nothing matches', () => {
    const { analysis } = analyzeMatch(makeParsed(), makeVacancy([MUST_MISSING]));
    const req = analysis.requirements[0];
    expect(req?.coverage).toBe(0);
    expect(req?.evidenceFactIds).toHaveLength(0);
    expect(analysis.missing).toEqual([{ requirementId: 'r-k8s', text: 'Kubernetes' }]);
  });

  it('lowers the score through the must-have gate when a must-have is unmet', () => {
    const met = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET, MUST_MET]));
    const unmet = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET, MUST_MISSING]));
    expect(met.score).toBe(100);
    expect(unmet.score).toBeLessThan(met.score);
    // gate = max(0.15, 1 - 0.6 * 1) = 0.4 over C = 0.5/2.1
    expect(unmet.score).toBe(Math.round(100 * (0.5 / 2.1) * 0.4));
  });

  it('penalizes a missing optional requirement far less than a missing must-have', () => {
    const optionalMissing = analyzeMatch(makeParsed(), makeVacancy([OPTIONAL_MISSING, MUST_MET]));
    const mustMissing = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET, MUST_MISSING]));
    // optional missing keeps the must-have gate open → much higher score
    expect(optionalMissing.score).toBeGreaterThan(mustMissing.score);
    expect(optionalMissing.score).toBe(Math.round(100 * (1.6 / 2.1) * 1));
  });

  it('uses gate = 1 when there are no must-have requirements', () => {
    const { score } = analyzeMatch(makeParsed(), makeVacancy([SKILL_MET]));
    expect(score).toBe(100);
  });
});
