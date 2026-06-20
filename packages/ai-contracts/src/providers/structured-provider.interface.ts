import type { AiProviderId } from '../common/ai-task';
import type { CompletionRequest, StructuredResponse } from './provider.types';

export interface LlmStructuredProvider {
  readonly id: AiProviderId;
  completeStructured<T>(
    request: CompletionRequest & { jsonSchema: Record<string, unknown> },
  ): Promise<StructuredResponse<T>>;
  supports(model: string): boolean;
}
