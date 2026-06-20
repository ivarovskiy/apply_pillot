import { Global, Module } from '@nestjs/common';
import {
  createValidatorRegistry,
  registerCoreValidators,
  type ValidatorRegistry,
} from '@applypilot/ai-contracts';

/** Injection token for the framework-free ValidatorRegistry. */
export const VALIDATOR_REGISTRY = Symbol('VALIDATOR_REGISTRY');

/**
 * NestJS-only wiring for the @applypilot/ai-contracts validator registry.
 * The registry itself stays framework-free; this module just provides it.
 * Concrete JSONB schemas/upcasters are registered here in a later stage.
 */
@Global()
@Module({
  providers: [
    {
      provide: VALIDATOR_REGISTRY,
      useFactory: (): ValidatorRegistry => {
        const registry = createValidatorRegistry();
        registerCoreValidators(registry);
        return registry;
      },
    },
  ],
  exports: [VALIDATOR_REGISTRY],
})
export class AiValidationModule {}
