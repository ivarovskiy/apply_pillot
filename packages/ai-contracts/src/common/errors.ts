import type { AiProviderId, AiTask } from './ai-task';

export type AiErrorKind =
  | 'VALIDATION_FAILED'
  | 'PROVIDER_RATE_LIMITED'
  | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_TIMEOUT'
  | 'CONTEXT_LENGTH_EXCEEDED'
  | 'CONTENT_FILTERED'
  | 'QUOTA_EXCEEDED'
  | 'NON_RETRYABLE';

export interface AiError {
  kind: AiErrorKind;
  task: AiTask;
  provider?: AiProviderId;
  attempt: number;
  retryable: boolean;
  cause?: unknown;
}
