import type { ParsedResumeContent, VacancyNormalizedV1 } from '@applypilot/shared-types';
import { computeMatchInputHash } from './match-input';

const parsedContent: ParsedResumeContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: null, email: null, phone: null, location: null, links: [] },
  summary: null,
  skills: [{ name: 'TypeScript', category: null, level: null }],
  experience: [],
  education: [],
  certifications: [],
  facts: [{ id: 'f1', type: 'TEXT', text: 'TypeScript', confidence: 1, source: 'stub' }],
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
  ],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};

const base = {
  userId: 'user-1',
  resumeId: 'resume-1',
  parsedContent,
  vacancyId: 'vacancy-1',
  normalized,
};

describe('computeMatchInputHash', () => {
  it('is deterministic for identical inputs', () => {
    expect(computeMatchInputHash(base)).toBe(computeMatchInputHash({ ...base }));
  });

  it('is prefixed sha256', () => {
    expect(computeMatchInputHash(base)).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it('changes when the user, resume or vacancy identity changes', () => {
    const h = computeMatchInputHash(base);
    expect(computeMatchInputHash({ ...base, userId: 'user-2' })).not.toBe(h);
    expect(computeMatchInputHash({ ...base, resumeId: 'resume-2' })).not.toBe(h);
    expect(computeMatchInputHash({ ...base, vacancyId: 'vacancy-2' })).not.toBe(h);
  });

  it('changes when resume content changes', () => {
    const h = computeMatchInputHash(base);
    const changed = {
      ...base,
      parsedContent: { ...parsedContent, summary: 'different' },
    };
    expect(computeMatchInputHash(changed)).not.toBe(h);
  });
});
