import { VacancyNormalizedV1Schema } from '@applypilot/shared-types';
import { VacancyRequirementExtractorStub } from './vacancy-requirement-extractor.stub';
import type { VacancyExtractInput } from './vacancy-requirement.provider';

const input: VacancyExtractInput = {
  vacancyId: 'v1',
  title: 'Senior Backend Engineer',
  company: null,
  location: null,
  url: null,
  sourceType: 'PASTE',
  descriptionText: [
    'Senior Backend Engineer',
    'Requirements:',
    '- 5 years experience with TypeScript',
    '- Knowledge of PostgreSQL and Redis',
    '- Must have experience with Node.js',
  ].join('\n'),
};

describe('VacancyRequirementExtractorStub', () => {
  const extractor = new VacancyRequirementExtractorStub();

  it('produces deterministic, valid vacancy-normalized@v1 with requirements', async () => {
    const a = await extractor.extract(input);
    const b = await extractor.extract(input);

    expect(a).toEqual(b);
    expect(a.source).toBe('stub');
    expect(VacancyNormalizedV1Schema.safeParse(a).success).toBe(true);
    expect(a.requirements.length).toBeGreaterThan(0);
    expect(a.requirements.some((r) => r.mustHave)).toBe(true);
    expect(a.seniority).toBe('senior');
  });

  it('produces valid (empty-requirements) output for text without patterns', async () => {
    const plain = await extractor.extract({
      ...input,
      descriptionText: 'A short description with no lists.',
    });
    expect(VacancyNormalizedV1Schema.safeParse(plain).success).toBe(true);
  });

  it('the validator rejects invalid normalized output', () => {
    expect(VacancyNormalizedV1Schema.safeParse({ schemaVersion: 1, source: 'stub' }).success).toBe(
      false,
    );
  });

  const SAMPLE = [
    'Frontend Developer / Full-stack Developer',
    'We are looking for a Frontend Developer with strong experience in React, TypeScript, JavaScript, HTML, CSS, REST API integrations, and responsive web applications.',
    'Requirements:',
    '* 2+ years of experience with React',
    '* Strong TypeScript knowledge',
    '* Experience with REST APIs',
    '* Understanding of authentication flows',
    '* Experience with forms and dashboards',
    '* Git experience',
    '* Basic backend understanding with Node.js or NestJS is a plus',
    '* PostgreSQL or SQL experience is a plus',
    '* Docker experience is a plus',
    'Responsibilities:',
    '* Build user-facing web application features',
    '* Integrate frontend with backend APIs',
    '* Improve UI/UX and responsive layouts',
    '* Work with application state and forms',
    '* Collaborate on product features',
    'Nice to have:',
    '* NestJS',
    '* PostgreSQL',
    '* Docker',
    '* Testing experience',
  ].join('\n');

  describe('section-aware priority classification (sample vacancy)', () => {
    it('classifies core requirements must-have and downgrades plus / nice-to-have to optional', async () => {
      const out = await extractor.extract({ ...input, descriptionText: SAMPLE });
      const mustHave = out.requirements.filter((r) => r.mustHave);
      const optional = out.requirements.filter((r) => !r.mustHave);

      // Responsibilities are routed out of the requirements list.
      expect(out.responsibilities).toHaveLength(5);
      expect(out.requirements.some((r) => /Build user-facing/.test(r.text))).toBe(false);

      // Requirements (9) + Nice-to-have (4) = 13; 6 must-have, 7 optional.
      expect(out.requirements).toHaveLength(13);
      expect(mustHave).toHaveLength(6);
      expect(optional).toHaveLength(7);

      const find = (re: RegExp) => out.requirements.find((r) => re.test(r.text));
      expect(find(/React/)?.mustHave).toBe(true);
      expect(find(/TypeScript/)?.mustHave).toBe(true);
      expect(find(/REST APIs/)?.mustHave).toBe(true);
      expect(find(/Git experience/)?.mustHave).toBe(true);

      // "is a plus" and the Nice-to-have section stay optional.
      expect(find(/Docker experience is a plus/)?.mustHave).toBe(false);
      expect(find(/^NestJS$/)?.mustHave).toBe(false);
    });
  });
});
