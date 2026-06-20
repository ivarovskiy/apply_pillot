import { Injectable } from '@nestjs/common';
import type {
  AiCallContext,
  AiGateway,
  AiResult,
  CapabilityDefinition,
} from '@applypilot/ai-contracts';

/** Stage 0 placeholder. Real provider-backed gateway lands with the AI layer. */
@Injectable()
export class NotImplementedAiGateway implements AiGateway {
  execute<Req, Res>(
    _capability: CapabilityDefinition<Req, Res>,
    _input: Req,
    _ctx: AiCallContext,
  ): Promise<AiResult<Res>> {
    return Promise.reject(new Error('AiGateway is not implemented in Stage 0'));
  }
}
