import { VacancyNormalizedV1Schema } from '@applypilot/shared-types';
import type { LlmStructuredProvider } from '@applypilot/ai-contracts';
import { OpenAiVacancyRequirementProvider } from './openai-vacancy-requirement.provider';
import type { VacancyExtractInput } from './vacancy-requirement.provider';

const input: VacancyExtractInput = {
  vacancyId: 'v1',
  title: 'Senior Backend Engineer',
  company: 'Acme',
  location: null,
  url: null,
  sourceType: 'PASTE',
  descriptionText: 'Must have experience with Node.js',
};

const validValue = {
  schemaVersion: 1,
  source: 'openai',
  title: 'Senior Backend Engineer',
  company: 'Acme',
  location: null,
  requirements: [
    {
      id: 'r1',
      type: 'EXPERIENCE',
      text: 'Node.js',
      mustHave: true,
      weight: 0.8,
      keywords: ['node.js'],
    },
  ],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};

describe('OpenAiVacancyRequirementProvider', () => {
  it('calls the structured port with a no-fabrication prompt and returns valid output', async () => {
    const completeStructured = jest.fn().mockResolvedValue({
      value: validValue,
      finishReason: 'stop',
      usage: { tokensIn: 10, tokensOut: 20 },
      raw: {},
    });
    const llm = {
      id: 'OPENAI',
      completeStructured,
      supports: () => true,
    } as unknown as LlmStructuredProvider;

    const provider = new OpenAiVacancyRequirementProvider(llm);
    const result = await provider.extract(input);

    expect(result.source).toBe('openai');
    expect(VacancyNormalizedV1Schema.safeParse(result).success).toBe(true);

    const request = completeStructured.mock.calls[0]?.[0] as {
      system: string;
      messages: { content: string }[];
    };
    expect(request.system).toContain('Do NOT invent');
    expect(request.system).toContain('mustHave');
    expect(request.messages[0]?.content).toContain('Must have experience with Node.js');
  });

  it('produces output the validator rejects when the model returns junk', async () => {
    const completeStructured = jest.fn().mockResolvedValue({
      value: { garbage: true },
      finishReason: 'stop',
      usage: { tokensIn: 1, tokensOut: 1 },
      raw: {},
    });
    const llm = {
      id: 'OPENAI',
      completeStructured,
      supports: () => true,
    } as unknown as LlmStructuredProvider;

    const provider = new OpenAiVacancyRequirementProvider(llm);
    const result = await provider.extract(input);

    expect(VacancyNormalizedV1Schema.safeParse(result).success).toBe(false);
  });
});
