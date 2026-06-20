import type { AiProviderId } from '../common/ai-task';
import type { RawUsage } from '../common/usage';

export interface PricingProvider {
  costMicros(provider: AiProviderId, model: string, usage: RawUsage): bigint;
}
