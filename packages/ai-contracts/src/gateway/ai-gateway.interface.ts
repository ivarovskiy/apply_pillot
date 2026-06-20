import type { AiTask, PromptRef } from '../common/ai-task';
import type { AiCallContext } from '../common/context';
import type { AiResult } from '../common/result';
import type { SchemaId } from '../validators/schema-version';

/**
 * Describes one AI capability. Typed per-task methods are added in Phase 1;
 * the gateway runs any definition through a single choke point.
 */
export interface CapabilityDefinition<Req, Res> {
  readonly task: AiTask;
  readonly promptVersion: PromptRef;
  readonly inputSchema: SchemaId;
  readonly outputSchema: SchemaId;
  /** phantom — ties the definition to its request/response types */
  readonly __req?: Req;
  readonly __res?: Res;
}

/**
 * The single AI choke point. Implemented in infra/ai (Phase 1). Domain
 * modules depend on this interface and never on provider SDKs.
 */
export interface AiGateway {
  execute<Req, Res>(
    capability: CapabilityDefinition<Req, Res>,
    input: Req,
    ctx: AiCallContext,
  ): Promise<AiResult<Res>>;
}
