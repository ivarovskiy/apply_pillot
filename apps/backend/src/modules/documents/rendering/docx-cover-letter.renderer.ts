import { Injectable } from '@nestjs/common';
import type { DocumentContentCoverLetterV1, RenderFormat } from '@applypilot/shared-types';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { type DocumentRenderer, REVIEW_MARKER, type RenderContext } from './document-renderer';

/**
 * Deterministic DOCX cover letter renderer (pure-Node `docx`). Title, optional
 * review marker, recipient line, then one paragraph per cover letter paragraph.
 */
@Injectable()
export class DocxCoverLetterRenderer implements DocumentRenderer<DocumentContentCoverLetterV1> {
  readonly format: RenderFormat = 'DOCX';
  readonly contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  readonly fileName = 'cover-letter.docx';

  render(ctx: RenderContext<DocumentContentCoverLetterV1>): Promise<Buffer> {
    const { recipient } = ctx.content;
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
    if (recipient.role || recipient.company) {
      const target = [recipient.role, recipient.company]
        .filter((v): v is string => Boolean(v))
        .join(' — ');
      children.push(
        new Paragraph({ children: [new TextRun({ text: `Re: ${target}`, bold: true })] }),
      );
    }

    for (const paragraph of ctx.content.paragraphs) {
      children.push(new Paragraph({ text: paragraph.text }));
    }

    const doc = new Document({ sections: [{ children }] });
    return Packer.toBuffer(doc).then((buf) => Buffer.from(buf));
  }
}
