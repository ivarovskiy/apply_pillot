import { Injectable } from '@nestjs/common';
import type { DocumentContentCoverLetterV1, RenderFormat } from '@applypilot/shared-types';
import {
  type DocumentRenderer,
  REVIEW_MARKER,
  type RenderContext,
  escapeHtml as esc,
} from './document-renderer';

/**
 * Deterministic, dependency-free HTML cover letter renderer. All user content is
 * escaped; a non-submittable version always carries the visible review banner.
 */
@Injectable()
export class HtmlCoverLetterRenderer implements DocumentRenderer<DocumentContentCoverLetterV1> {
  readonly format: RenderFormat = 'HTML';
  readonly contentType = 'text/html; charset=utf-8';
  readonly fileName = 'cover-letter.html';

  render(ctx: RenderContext<DocumentContentCoverLetterV1>): Promise<Buffer> {
    const { recipient } = ctx.content;
    const parts: string[] = [];
    parts.push('<!doctype html>');
    parts.push('<html lang="en"><head><meta charset="utf-8">');
    parts.push(`<title>${esc(ctx.title)}</title>`);
    parts.push('</head><body>');

    if (ctx.reviewRequired) {
      parts.push(
        `<div role="alert" data-review-marker="true" style="border:2px solid #b00;padding:8px;font-weight:bold;color:#b00">${esc(
          REVIEW_MARKER,
        )}</div>`,
      );
    }

    parts.push(`<h1>${esc(ctx.title)}</h1>`);
    parts.push(`<p data-status>${esc(ctx.statusLabel)}</p>`);
    if (recipient.role || recipient.company) {
      const target = [recipient.role, recipient.company]
        .filter((v): v is string => Boolean(v))
        .map(esc)
        .join(' — ');
      parts.push(`<p data-recipient>Re: ${target}</p>`);
    }

    for (const paragraph of ctx.content.paragraphs) {
      parts.push(`<p>${esc(paragraph.text)}</p>`);
    }

    parts.push('</body></html>');
    return Promise.resolve(Buffer.from(parts.join('\n'), 'utf8'));
  }
}
