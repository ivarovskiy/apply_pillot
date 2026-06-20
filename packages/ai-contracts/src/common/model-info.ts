import type { AiProviderId, AiTask, PromptRef, SchemaVersion } from './ai-task';

export interface ModelParams {
  temperature: number;
  maxTokens: number;
  topP?: number;
  jsonMode?: boolean;
}

/** Per-task provider/model selection (config-driven, swappable). */
export interface ModelPolicy {
  task: AiTask;
  primary: { provider: AiProviderId; model: string; params: ModelParams };
  fallback?: { provider: AiProviderId; model: string; params: ModelParams };
}

/** Reproducibility descriptor persisted into every artifact's modelInfo JSONB. */
export interface ModelInfo {
  schemaVersion: SchemaVersion;
  task: AiTask;
  provider: AiProviderId;
  model: string;
  promptVersion: PromptRef;
  params: ModelParams;
  finishReason: string;
  requestId?: string;
  startedAt: string;
  completedAt: string;
}
