import { Injectable } from '@nestjs/common';
import type { DocumentContentResumeV1, RenderFormat } from '@applypilot/shared-types';
import {
  type DocumentRenderer,
  REVIEW_MARKER,
  type RenderContext,
  escapeHtml as esc,
} from './document-renderer';

/**
 * Deterministic, dependency-free HTML resume renderer. Emits simple semantic HTML
 * with all user content escaped. A non-submittable version always carries a visible
 * review banner — it is never silently dropped.
 */
@Injectable()
export class HtmlResumeRenderer implements DocumentRenderer<DocumentContentResumeV1> {
  readonly format: RenderFormat = 'HTML';
  readonly contentType = 'text/html; charset=utf-8';
  readonly fileName = 'resume.html';

  render(ctx: RenderContext<DocumentContentResumeV1>): Promise<Buffer> {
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

    for (const section of ctx.content.sections) {
      parts.push('<section>');
      parts.push(`<h2>${esc(section.title)}</h2>`);
      parts.push('<ul>');
      for (const item of section.items) {
        parts.push(`<li>${esc(item.text)}</li>`);
      }
      parts.push('</ul>');
      parts.push('</section>');
    }

    parts.push('</body></html>');
    return Promise.resolve(Buffer.from(parts.join('\n'), 'utf8'));
  }
}
