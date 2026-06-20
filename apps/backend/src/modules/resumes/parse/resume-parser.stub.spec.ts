import { ResumeParsedV1Schema } from '@applypilot/shared-types';
import { ResumeParserStub } from './resume-parser.stub';
import type { ResumeParseInput } from './resume-parse.provider';

function makeInput(extractedText: string): ResumeParseInput {
  return {
    resumeId: 'r1',
    originalName: 'cv.docx',
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    sizeBytes: 100,
    storageKey: 'resumes/u1/r1/original.docx',
    extractedText,
    extractionWarnings: [],
  };
}

const STRUCTURED = [
  'John Doe',
  'john@doe.test',
  'Summary',
  'Senior frontend engineer with 5 years of experience.',
  'Skills',
  'React, TypeScript, Node.js',
  '- GraphQL',
  'Experience',
  'Senior Engineer at Acme',
  '- Built dashboards',
  'Junior Developer at Foo',
  'Education',
  'BSc Computer Science, MIT',
  'Certifications',
  'AWS Certified Developer',
].join('\n');

describe('ResumeParserStub', () => {
  const parser = new ResumeParserStub();

  it('is deterministic and always valid resume-parsed@v1', async () => {
    const a = await parser.parse(makeInput(STRUCTURED));
    const b = await parser.parse(makeInput(STRUCTURED));
    expect(a).toEqual(b);
    expect(ResumeParsedV1Schema.safeParse(a).success).toBe(true);
    expect(a.source).toBe('stub');
  });

  it('extracts structured sections from a simple DOCX-style resume', async () => {
    const parsed = await parser.parse(makeInput(STRUCTURED));

    expect(parsed.summary).toBe('Senior frontend engineer with 5 years of experience.');
    expect(parsed.skills.map((s) => s.name)).toEqual(['React', 'TypeScript', 'Node.js', 'GraphQL']);

    expect(parsed.experience).toHaveLength(2);
    expect(parsed.experience[0]).toMatchObject({
      title: 'Senior Engineer',
      company: 'Acme',
      bullets: ['Built dashboards'],
    });
    expect(parsed.experience[1]).toMatchObject({ title: 'Junior Developer', company: 'Foo' });

    expect(parsed.education).toHaveLength(1);
    expect(parsed.education[0]?.institution).toBe('BSc Computer Science, MIT');
    expect(parsed.certifications.map((c) => c.name)).toEqual(['AWS Certified Developer']);

    expect(parsed.candidate.email).toBe('john@doe.test');
    expect(parsed.facts.length).toBeGreaterThan(0);
  });

  it('does not fabricate dates, companies or levels', async () => {
    const parsed = await parser.parse(makeInput(STRUCTURED));
    for (const exp of parsed.experience) {
      expect(exp.startDate).toBeNull();
      expect(exp.endDate).toBeNull();
    }
    for (const skill of parsed.skills) {
      expect(skill.level).toBeNull();
      expect(skill.category).toBeNull();
    }
  });

  it('stays conservative (empty structured arrays) when there are no section headings', async () => {
    const parsed = await parser.parse(makeInput('Jane Doe\nSome freeform text\nGo, Rust'));
    expect(ResumeParsedV1Schema.safeParse(parsed).success).toBe(true);
    expect(parsed.summary).toBeNull();
    expect(parsed.skills).toHaveLength(0);
    expect(parsed.experience).toHaveLength(0);
    // facts still carry the raw lines so matching has evidence to work with.
    expect(parsed.facts.map((f) => f.text)).toContain('Go, Rust');
  });
});
