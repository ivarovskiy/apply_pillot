import type { RenderFormat } from '@applypilot/shared-types';

export interface RenderContext<TContent> {
  content: TContent;
  title: string;
  /** True when the version is not VERIFIED/submittable — a visible review marker is mandatory. */
  reviewRequired: boolean;
  statusLabel: string;
}

/**
 * A renderer is a pure formatting operation over an already-generated
 * DocumentVersion.content. It must never add, remove, or alter claims — it only
 * lays out the existing content and stamps the review marker when required.
 */
export interface DocumentRenderer<TContent> {
  readonly format: RenderFormat;
  readonly contentType: string;
  readonly fileName: string;
  render(ctx: RenderContext<TContent>): Promise<Buffer>;
}

/** Escape user content for safe HTML embedding. Shared by HTML renderers. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const REVIEW_MARKER = 'NEEDS REVIEW — NOT APPROVED FOR SUBMISSION';
