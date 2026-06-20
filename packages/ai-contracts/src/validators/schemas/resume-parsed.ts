import { type ParsedResumeContent, ResumeParsedV1Schema } from '@applypilot/shared-types';
import { type Validator, zodValidator } from '../registry';

/** resume-parsed@v1 — validates AI/stub resume parse output before persistence. */
export const resumeParsedV1Validator: Validator<ParsedResumeContent> = zodValidator(
  { key: 'resume-parsed', version: 1 },
  ResumeParsedV1Schema,
);
