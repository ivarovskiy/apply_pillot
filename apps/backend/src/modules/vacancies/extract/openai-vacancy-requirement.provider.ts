import { Inject, Injectable } from '@nestjs/common';
import type { LlmStructuredProvider } from '@applypilot/ai-contracts';
import type { VacancyNormalizedV1 } from '@applypilot/shared-types';
import { LLM_STRUCTURED_PROVIDER } from '../../../infra/ai/openai/openai.module';
import type {
  VacancyExtractInput,
  VacancyRequirementProvider,
} from './vacancy-requirement.provider';

const VACANCY_NORMALIZED_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    schemaVersion: { type: 'number' },
    source: { type: 'string' },
    title: { type: ['string', 'null'] },
    company: { type: ['string', 'null'] },
    location: { type: ['string', 'null'] },
    requirements: { type: 'array' },
    responsibilities: { type: 'array' },
    benefits: { type: 'array' },
    seniority: { type: ['string', 'null'] },
    employmentType: { type: ['string', 'null'] },
    remotePolicy: { type: ['string', 'null'] },
  },
};

const SYSTEM_PROMPT = [
  'You extract structured requirements from a job vacancy.',
  'Extract ONLY requirements explicitly present in the vacancy text.',
  'Do NOT invent missing requirements.',
  'Do NOT infer company, location, seniority or employment type unless explicitly stated.',
  'Preserve original wording where useful.',
  'Classify each requirement into one of: SKILL, EXPERIENCE, EDUCATION, CERTIFICATION, LANGUAGE, RESPONSIBILITY, OTHER.',
  'Set mustHave=true only when the text clearly says required, must, mandatory, essential or equivalent.',
  'Use empty arrays or null when data is absent. Return JSON only.',
].join(' ');

/**
 * OpenAI-backed vacancy requirement extractor. Depends on the ai-contracts
 * structured provider port — the OpenAI SDK is never imported here (only in infra/ai).
 */
@Injectable()
export class OpenAiVacancyRequirementProvider implements VacancyRequirementProvider {
  constructor(@Inject(LLM_STRUCTURED_PROVIDER) private readonly llm: LlmStructuredProvider) {}

  async extract(input: VacancyExtractInput): Promise<VacancyNormalizedV1> {
    const userContent = [
      `Vacancy title: ${input.title ?? '(unknown)'}`,
      `Company: ${input.company ?? '(unknown)'}`,
      `Location: ${input.location ?? '(unknown)'}`,
      `Source: ${input.sourceType}${input.url ? ` (${input.url})` : ''}`,
      '',
      'Vacancy text:',
      input.descriptionText,
    ].join('\n');

    const response = await this.llm.completeStructured<VacancyNormalizedV1>({
      promptVersion: 'vacancy-extract@1',
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      params: { temperature: 0, maxTokens: 2000 },
      jsonSchema: VACANCY_NORMALIZED_JSON_SCHEMA,
    });

    // Force provenance; the runner validates the full shape.
    return { ...response.value, schemaVersion: 1, source: 'openai' };
  }
}
