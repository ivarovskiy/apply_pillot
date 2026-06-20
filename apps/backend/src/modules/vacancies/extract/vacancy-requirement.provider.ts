import type { VacancyNormalizedV1 } from '@applypilot/shared-types';

/** Input passed to an extraction provider — vacancy metadata + description text. */
export interface VacancyExtractInput {
  vacancyId: string;
  title: string | null;
  company: string | null;
  location: string | null;
  url: string | null;
  sourceType: string;
  descriptionText: string;
}

/** Pluggable vacancy requirement extractor (stub or OpenAI). Output is validated by the runner. */
export interface VacancyRequirementProvider {
  extract(input: VacancyExtractInput): Promise<VacancyNormalizedV1>;
}

/** DI token resolved to the configured provider (VACANCY_EXTRACT_PROVIDER). */
export const VACANCY_EXTRACT_PROVIDER = Symbol('VACANCY_EXTRACT_PROVIDER');
