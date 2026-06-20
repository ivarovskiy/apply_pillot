import { Inject, Injectable } from '@nestjs/common';
import type { LlmStructuredProvider } from '@applypilot/ai-contracts';
import type { ParsedResumeContent } from '@applypilot/shared-types';
import { LLM_STRUCTURED_PROVIDER } from '../../../infra/ai/openai/openai.module';
import type { ResumeParseInput, ResumeParseProvider } from './resume-parse.provider';

const RESUME_PARSED_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    schemaVersion: { type: 'number' },
    source: { type: 'string' },
    candidate: { type: 'object' },
    summary: { type: ['string', 'null'] },
    skills: { type: 'array' },
    experience: { type: 'array' },
    education: { type: 'array' },
    certifications: { type: 'array' },
    facts: { type: 'array' },
  },
};

const SYSTEM_PROMPT = [
  'You extract structured data from the provided resume text.',
  'Extract ONLY facts explicitly present in the text.',
  'Do NOT infer or invent missing dates, employers, degrees, titles or skills.',
  'When a field is absent, return null (or an empty array). Preserve original wording where useful.',
  'Return JSON only.',
].join(' ');

/**
 * OpenAI-backed resume parser. Depends on the ai-contracts structured provider
 * port — the OpenAI SDK is never imported here (only in infra/ai).
 */
@Injectable()
export class OpenAiResumeParseProvider implements ResumeParseProvider {
  constructor(@Inject(LLM_STRUCTURED_PROVIDER) private readonly llm: LlmStructuredProvider) {}

  async parse(input: ResumeParseInput): Promise<ParsedResumeContent> {
    const userContent = [
      `Resume file: ${input.originalName} (${input.contentType})`,
      '',
      'Resume text:',
      input.extractedText,
    ].join('\n');

    const response = await this.llm.completeStructured<ParsedResumeContent>({
      promptVersion: 'resume-parse@1',
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userContent }],
      params: { temperature: 0, maxTokens: 2000 },
      jsonSchema: RESUME_PARSED_JSON_SCHEMA,
    });

    // Force provenance; the runner validates the full shape.
    return { ...response.value, schemaVersion: 1, source: 'openai' };
  }
}
