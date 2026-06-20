import { Module } from '@nestjs/common';
import { OpenAiStructuredProvider } from './openai-structured.provider';

/** Injection token for the structured-output LLM provider (ai-contracts port). */
export const LLM_STRUCTURED_PROVIDER = Symbol('LLM_STRUCTURED_PROVIDER');

@Module({
  providers: [{ provide: LLM_STRUCTURED_PROVIDER, useClass: OpenAiStructuredProvider }],
  exports: [LLM_STRUCTURED_PROVIDER],
})
export class OpenAiModule {}
