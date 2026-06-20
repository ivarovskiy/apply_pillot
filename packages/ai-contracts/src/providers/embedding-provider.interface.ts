import type { AiProviderId } from '../common/ai-task';
import type { EmbeddingRequest, EmbeddingResponse } from './provider.types';

export interface LlmEmbeddingProvider {
  readonly id: AiProviderId;
  embed(request: EmbeddingRequest): Promise<EmbeddingResponse>;
}
