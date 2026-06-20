import { z } from 'zod';

/** Task-oriented AI capabilities (mirrors the DB AiTask enum). */
export const AiTask = z.enum([
  'REQUIREMENT_EXTRACTION',
  'RESUME_PARSE',
  'COVERAGE_SCORING',
  'RESUME_GENERATION',
  'COVER_LETTER_GENERATION',
  'FABRICATION_VERIFICATION',
  'EMBEDDING',
]);
export type AiTask = z.infer<typeof AiTask>;

export const AiProviderId = z.enum(['OPENAI', 'ANTHROPIC']);
export type AiProviderId = z.infer<typeof AiProviderId>;

export type SchemaVersion = number;

/** Versioned prompt reference, e.g. "requirement-extraction@2026-06-01.3". */
export type PromptRef = `${string}@${string}`;
