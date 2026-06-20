import type { ModelInfo } from './model-info';
import type { Usage } from './usage';

export type CacheOutcome = 'HIT' | 'MISS' | 'BYPASS';

/** Validated output of any gateway call, with provenance and cost. */
export interface AiResult<T> {
  output: T;
  modelInfo: ModelInfo;
  usage: Usage;
  cache: CacheOutcome;
}
