import { Injectable } from '@nestjs/common';
import type {
  AiProviderId,
  CompletionRequest,
  LlmStructuredProvider,
  StructuredResponse,
} from '@applypilot/ai-contracts';
import OpenAI from 'openai';
import { AppConfigService } from '../../../shared/config/config.service';

type StructuredRequest = CompletionRequest & { jsonSchema: Record<string, unknown> };

/**
 * OpenAI implementation of the ai-contracts LlmStructuredProvider. The OpenAI
 * SDK is imported ONLY here (infra/ai). The client is created lazily so the
 * provider can exist in stub mode without an API key.
 */
@Injectable()
export class OpenAiStructuredProvider implements LlmStructuredProvider {
  readonly id: AiProviderId = 'OPENAI';
  private client?: OpenAI;

  constructor(private readonly config: AppConfigService) {}

  supports(): boolean {
    return true;
  }

  async completeStructured<T>(request: StructuredRequest): Promise<StructuredResponse<T>> {
    const client = this.getClient();
    const completion = await client.chat.completions.create({
      model: this.config.openaiModel,
      temperature: request.params.temperature,
      max_tokens: request.params.maxTokens,
      messages: [
        { role: 'system', content: request.system },
        ...request.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'resume_parsed', schema: request.jsonSchema },
      },
    });

    const choice = completion.choices[0];
    const content = choice?.message.content ?? '{}';
    const value = JSON.parse(content) as T;

    return {
      value,
      finishReason: choice?.finish_reason ?? 'stop',
      usage: {
        tokensIn: completion.usage?.prompt_tokens ?? 0,
        tokensOut: completion.usage?.completion_tokens ?? 0,
      },
      raw: completion,
    };
  }

  private getClient(): OpenAI {
    if (!this.client) {
      const apiKey = this.config.openaiApiKey;
      if (!apiKey) {
        throw new Error('OPENAI_API_KEY is required when RESUME_PARSE_PROVIDER=openai');
      }
      this.client = new OpenAI({ apiKey });
    }
    return this.client;
  }
}
