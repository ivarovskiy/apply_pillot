import type { AiProviderId } from '../common/ai-task';
import type { CompletionRequest, CompletionResponse } from './provider.types';

export interface LlmCompletionProvider {
  readonly id: AiProviderId;
  complete(request: CompletionRequest): Promise<CompletionResponse>;
}
