import type { CapabilityDefinition } from '@applypilot/ai-contracts';
import { NotImplementedAiGateway } from './not-implemented.gateway';

describe('NotImplementedAiGateway', () => {
  it('rejects execute() with a NotImplemented error', async () => {
    const gateway = new NotImplementedAiGateway();
    const capability: CapabilityDefinition<unknown, unknown> = {
      task: 'EMBEDDING',
      promptVersion: 'embedding@1',
      inputSchema: { key: 'metadata', version: 1 },
      outputSchema: { key: 'metadata', version: 1 },
    };

    await expect(gateway.execute(capability, {}, { traceId: 'test' })).rejects.toThrow(
      'not implemented',
    );
  });
});
