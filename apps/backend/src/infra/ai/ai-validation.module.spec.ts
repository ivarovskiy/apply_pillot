import { Test } from '@nestjs/testing';
import type { ValidatorRegistry } from '@applypilot/ai-contracts';
import { AiValidationModule, VALIDATOR_REGISTRY } from './ai-validation.module';

describe('AiValidationModule', () => {
  it('provides a resolvable ValidatorRegistry through NestJS DI', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AiValidationModule],
    }).compile();

    const registry = moduleRef.get<ValidatorRegistry>(VALIDATOR_REGISTRY);

    expect(registry).toBeDefined();
    expect(typeof registry.register).toBe('function');
    expect(typeof registry.get).toBe('function');
    expect(typeof registry.latestVersion).toBe('function');

    // No schemas registered yet → lookups throw (Stage 0 behaviour).
    expect(() => registry.get('metadata', 1)).toThrow();

    await moduleRef.close();
  });
});
