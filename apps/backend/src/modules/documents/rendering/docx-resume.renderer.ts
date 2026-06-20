import { Injectable } from '@nestjs/common';
import type { DocumentContentResumeV1, RenderFormat } from '@applypilot/shared-types';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { type DocumentRenderer, REVIEW_MARKER, type RenderContext } from './document-renderer';

/**
 * Deterministic DOCX resume renderer built on the pure-Node `docx` library — no
 * LibreOffice/OS tooling. Simple layout: title, optional review marker, then one
 * heading + bullet list per section. Content is taken verbatim from the version.
 */
@Injectable()
export class DocxResumeRenderer implements DocumentRenderer<DocumentContentResumeV1> {
  readonly format: RenderFormat = 'DOCX';
  readonly contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  readonly fileName = 'resume.docx';

  render(ctx: RenderContext<DocumentContentResumeV1>): Promise<Buffer> {
    const children: Paragraph[] = [];

    if (ctx.reviewRequired) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: REVIEW_MARKER, bold: true, color: 'BB0000' })],
        }),
      );
    }

    children.push(new Paragraph({ text: ctx.title, heading: HeadingLevel.TITLE }));
    children.push(
      new Paragraph({ children: [new TextRun({ text: ctx.statusLabel, italics: true })] }),
    );

    for (const section of ctx.content.sections) {
      children.push(new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_1 }));
      for (const item of section.items) {
        children.push(new Paragraph({ text: item.text, bullet: { level: 0 } }));
      }
    }

    const doc = new Document({ sections: [{ children }] });
    return Packer.toBuffer(doc).then((buf) => Buffer.from(buf));
  }
}
