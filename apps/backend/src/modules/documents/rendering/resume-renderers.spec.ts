import type { DocumentContentResumeV1 } from '@applypilot/shared-types';
import { DocxResumeRenderer } from './docx-resume.renderer';
import { REVIEW_MARKER, type RenderContext } from './document-renderer';
import { HtmlResumeRenderer } from './html-resume.renderer';

const content: DocumentContentResumeV1 = {
  schemaVersion: 1,
  type: 'RESUME',
  generationMode: 'AGGRESSIVE_GROUNDED',
  submittable: true,
  sections: [
    {
      id: 'experience',
      title: 'Experience',
      items: [
        { id: 'i1', text: 'Built services with <TypeScript> & "React"', claimIds: ['claim-1'] },
        { id: 'i2', text: 'Led a PostgreSQL migration', claimIds: ['claim-2'] },
      ],
    },
  ],
  claims: [
    {
      id: 'claim-1',
      text: 'Built services with <TypeScript> & "React"',
      provenance: 'VERIFIED',
      source: 'RESUME_EXTRACTION',
      claimPolicy: 'CAN_USE_IN_APPLICATION',
      evidenceFactIds: ['f1'],
      userClaimId: null,
      requirementId: null,
    },
    {
      id: 'claim-2',
      text: 'Led a PostgreSQL migration',
      provenance: 'VERIFIED',
      source: 'RESUME_EXTRACTION',
      claimPolicy: 'CAN_USE_IN_APPLICATION',
      evidenceFactIds: ['f2'],
      userClaimId: null,
      requirementId: null,
    },
  ],
};

const ctx = (reviewRequired: boolean): RenderContext<DocumentContentResumeV1> => ({
  content,
  title: 'Resume',
  reviewRequired,
  statusLabel: reviewRequired ? 'NEEDS REVIEW — NOT APPROVED' : 'APPROVED',
});

describe('HtmlResumeRenderer', () => {
  const renderer = new HtmlResumeRenderer();

  it('escapes user content', async () => {
    const html = (await renderer.render(ctx(false))).toString('utf8');
    expect(html).toContain('&lt;TypeScript&gt;');
    expect(html).toContain('&quot;React&quot;');
    expect(html).not.toContain('<TypeScript>');
  });

  it('renders all sections and items', async () => {
    const html = (await renderer.render(ctx(false))).toString('utf8');
    expect(html).toContain('<h2>Experience</h2>');
    expect(html).toContain('Led a PostgreSQL migration');
    expect((html.match(/<li>/g) ?? []).length).toBe(2);
  });

  it('includes the review marker only for non-submittable content', async () => {
    expect((await renderer.render(ctx(true))).toString('utf8')).toContain(REVIEW_MARKER);
    expect((await renderer.render(ctx(false))).toString('utf8')).not.toContain(REVIEW_MARKER);
  });
});

describe('DocxResumeRenderer', () => {
  const renderer = new DocxResumeRenderer();

  it('returns a non-empty .docx (zip) buffer', async () => {
    const buf = await renderer.render(ctx(false));
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.subarray(0, 2).toString('latin1')).toBe('PK'); // zip signature
  });

  it('grows with more content (section titles + items are included)', async () => {
    const empty: DocumentContentResumeV1 = { ...content, sections: [], claims: [] };
    const withSections = await renderer.render(ctx(false));
    const withoutSections = await renderer.render({ ...ctx(false), content: empty });
    expect(withSections.length).toBeGreaterThan(withoutSections.length);
  });
});
