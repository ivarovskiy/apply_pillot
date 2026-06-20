import type { DocumentContentCoverLetterV1 } from '@applypilot/shared-types';
import { DocxCoverLetterRenderer } from './docx-cover-letter.renderer';
import { REVIEW_MARKER, type RenderContext } from './document-renderer';
import { HtmlCoverLetterRenderer } from './html-cover-letter.renderer';

const content: DocumentContentCoverLetterV1 = {
  schemaVersion: 1,
  type: 'COVER_LETTER',
  generationMode: 'AGGRESSIVE_GROUNDED',
  submittable: true,
  recipient: { company: 'Acme & Co', role: 'Senior <Engineer>' },
  paragraphs: [
    { id: 'opening', text: 'I am writing to express my interest.', claimIds: [] },
    { id: 'fit', text: 'My experience includes "TypeScript" & PostgreSQL', claimIds: ['claim-1'] },
    { id: 'closing', text: 'Thank you.', claimIds: [] },
  ],
  claims: [
    {
      id: 'claim-1',
      text: 'My experience includes "TypeScript" & PostgreSQL',
      provenance: 'VERIFIED',
      source: 'RESUME_EXTRACTION',
      claimPolicy: 'CAN_USE_IN_APPLICATION',
      evidenceFactIds: ['f1'],
      userClaimId: null,
      requirementId: null,
    },
  ],
};

const ctx = (reviewRequired: boolean): RenderContext<DocumentContentCoverLetterV1> => ({
  content,
  title: 'Cover Letter',
  reviewRequired,
  statusLabel: reviewRequired ? 'NEEDS REVIEW — NOT APPROVED' : 'APPROVED',
});

describe('HtmlCoverLetterRenderer', () => {
  const renderer = new HtmlCoverLetterRenderer();

  it('escapes content and renders recipient + paragraphs', async () => {
    const html = (await renderer.render(ctx(false))).toString('utf8');
    expect(html).toContain('Senior &lt;Engineer&gt;');
    expect(html).toContain('Acme &amp; Co');
    expect(html).toContain('&quot;TypeScript&quot;');
    expect((html.match(/<p>/g) ?? []).length).toBe(3); // 3 paragraphs
  });

  it('includes the review marker only when required', async () => {
    expect((await renderer.render(ctx(true))).toString('utf8')).toContain(REVIEW_MARKER);
    expect((await renderer.render(ctx(false))).toString('utf8')).not.toContain(REVIEW_MARKER);
  });
});

describe('DocxCoverLetterRenderer', () => {
  it('returns a non-empty .docx (zip) buffer', async () => {
    const buf = await new DocxCoverLetterRenderer().render(ctx(false));
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.subarray(0, 2).toString('latin1')).toBe('PK');
  });
});
