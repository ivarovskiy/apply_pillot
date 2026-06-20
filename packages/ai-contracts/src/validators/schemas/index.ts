import type { ValidatorRegistry } from '../registry';
import { documentContentCoverLetterV1Validator } from './document-content-cover-letter';
import { documentContentResumeV1Validator } from './document-content-resume';
import { resumeParsedV1Validator } from './resume-parsed';
import { vacancyNormalizedV1Validator } from './vacancy-normalized';

export * from './resume-parsed';
export * from './vacancy-normalized';
export * from './document-content-resume';
export * from './document-content-cover-letter';

/** Registers all concrete JSONB validators known to ai-contracts. */
export function registerCoreValidators(registry: ValidatorRegistry): void {
  registry.register(resumeParsedV1Validator);
  registry.register(vacancyNormalizedV1Validator);
  registry.register(documentContentResumeV1Validator);
  registry.register(documentContentCoverLetterV1Validator);
}
