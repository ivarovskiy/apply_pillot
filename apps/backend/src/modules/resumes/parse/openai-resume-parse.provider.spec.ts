import { ResumeParsedV1Schema } from '@applypilot/shared-types';
import type { LlmStructuredProvider } from '@applypilot/ai-contracts';
import { OpenAiResumeParseProvider } from './openai-resume-parse.provider';
import type { ResumeParseInput } from './resume-parse.provider';

const input: ResumeParseInput = {
  resumeId: 'r1',
  originalName: 'cv.pdf',
  contentType: 'application/pdf',
  sizeBytes: 100,
  storageKey: 'resumes/u1/r1/original.pdf',
  extractedText: 'Jane Doe — Senior Engineer',
  extractionWarnings: [],
};

describe('OpenAiResumeParseProvider', () => {
  it('sends extracted text to the structured provider port (no network)', async () => {
    const completeStructured = jest.fn().mockResolvedValue({
      value: {
        schemaVersion: 1,
        source: 'openai',
        candidate: { name: 'Jane Doe', email: null, phone: null, location: null, links: [] },
        summary: null,
        skills: [],
        experience: [],
        education: [],
        certifications: [],
        facts: [],
      },
      finishReason: 'stop',
      usage: { tokensIn: 10, tokensOut: 20 },
      raw: {},
    });
    const llm = {
      id: 'OPENAI',
      completeStructured,
      supports: () => true,
    } as unknown as LlmStructuredProvider;

    const provider = new OpenAiResumeParseProvider(llm);
    const result = await provider.parse(input);

    expect(result.source).toBe('openai');
    expect(ResumeParsedV1Schema.safeParse(result).success).toBe(true);

    const request = completeStructured.mock.calls[0]?.[0] as { messages: { content: string }[] };
    expect(request.messages[0]?.content).toContain('Jane Doe — Senior Engineer');
  });
});
