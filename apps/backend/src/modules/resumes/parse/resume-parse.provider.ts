import type { ParsedResumeContent } from '@applypilot/shared-types';

/** Input passed to a parse provider — metadata plus extracted file text. */
export interface ResumeParseInput {
  resumeId: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  storageKey: string;
  extractedText: string;
  extractionWarnings: string[];
}

/** Pluggable resume parser (stub or OpenAI). Output is validated by the runner. */
export interface ResumeParseProvider {
  parse(input: ResumeParseInput): Promise<ParsedResumeContent>;
}

/** DI token resolved to the configured provider (RESUME_PARSE_PROVIDER). */
export const RESUME_PARSE_PROVIDER = Symbol('RESUME_PARSE_PROVIDER');
