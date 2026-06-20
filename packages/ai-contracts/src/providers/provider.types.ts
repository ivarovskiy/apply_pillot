import type { PromptRef } from '../common/ai-task';
import type { ModelParams } from '../common/model-info';
import type { RawUsage } from '../common/usage';

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CompletionRequest {
  promptVersion: PromptRef;
  system: string;
  messages: Message[];
  params: ModelParams;
}

export interface CompletionResponse {
  text: string;
  finishReason: string;
  usage: RawUsage;
  raw: unknown;
}

export interface StructuredResponse<T> {
  value: T;
  finishReason: string;
  usage: RawUsage;
  raw: unknown;
}

export interface EmbeddingRequest {
  input: string[];
  model: string;
}

export interface EmbeddingResponse {
  vectors: number[][];
  usage: RawUsage;
}
