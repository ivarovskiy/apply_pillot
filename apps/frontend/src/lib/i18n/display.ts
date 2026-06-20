import type { Translate } from './I18nProvider';

export type EnumKind =
  | 'documentType'
  | 'generationMode'
  | 'versionStatus'
  | 'verificationStatus'
  | 'provenance'
  | 'claimPolicy'
  | 'priority'
  | 'applicationStatus'
  | 'eventType'
  | 'resumeStatus'
  | 'jobStatus'
  | 'sourceType'
  | 'requirementType';

export type Tone = 'ok' | 'info' | 'warn' | 'danger' | 'neutral';

/** Turn a raw SCREAMING_SNAKE enum into a readable label (fallback, never raw). */
export function humanizeEnum(value: string): string {
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

const humanize = humanizeEnum;

/** Localized, human-readable label for a backend enum value. Never shows the raw enum. */
export function enumLabel(t: Translate, kind: EnumKind, value: string): string {
  const key = `enum.${kind}.${value}`;
  const label = t(key);
  return label === key ? humanize(value) : label;
}

const TONE: Record<string, Tone> = {
  // success
  VERIFIED: 'ok',
  APPROVED: 'ok',
  PARSED: 'ok',
  COMPLETED: 'ok',
  OFFER: 'ok',
  CAN_USE_IN_APPLICATION: 'ok',
  // informational / in-progress
  GENERATED: 'info',
  DRAFT: 'info',
  READY: 'info',
  INTERVIEW: 'info',
  PENDING: 'info',
  VERIFYING: 'info',
  QUEUED: 'info',
  ACTIVE: 'info',
  PARSING: 'info',
  UPLOADED: 'info',
  CREATED: 'info',
  DOCUMENTS_LINKED: 'info',
  STATUS_CHANGED: 'info',
  NOTE_ADDED: 'info',
  RESUME: 'info',
  COVER_LETTER: 'info',
  STRICT_VERIFIED: 'info',
  AGGRESSIVE_GROUNDED: 'info',
  INFERRED_FROM_VERIFIED: 'info',
  USER_PROVIDED: 'info',
  HIGH: 'info',
  // attention
  NEEDS_REVIEW: 'warn',
  NEEDS_USER_EVIDENCE: 'warn',
  LEARNING_ONLY: 'warn',
  LEARNING_TARGET: 'warn',
  PORTFOLIO_SUGGESTION: 'warn',
  USER_PROVIDED_UNVERIFIED: 'warn',
  USER_CONTROLLED_UNVERIFIED: 'warn',
  ASPIRATIONAL_DRAFT: 'warn',
  ASPIRATIONAL_ONLY: 'warn',
  UPLOAD_PENDING: 'warn',
  MEDIUM: 'warn',
  // failure
  FAILED: 'danger',
  PARSE_FAILED: 'danger',
  REJECTED: 'danger',
  LOW: 'danger',
  // terminal / neutral
  SUBMITTED: 'neutral',
  WITHDRAWN: 'neutral',
  PASTE: 'neutral',
  URL: 'neutral',
};

export function enumTone(value: string): Tone {
  return TONE[value] ?? 'neutral';
}
