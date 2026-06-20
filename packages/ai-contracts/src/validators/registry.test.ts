import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { createValidatorRegistry, zodValidator } from './registry';
import { ValidatorRegistryError } from './errors';

const schemaV1 = z.object({ schemaVersion: z.literal(1), name: z.string() });
type SampleV1 = z.infer<typeof schemaV1>;

describe('ValidatorRegistry', () => {
  it('register + get returns a working validator', () => {
    const reg = createValidatorRegistry();
    reg.register(zodValidator<SampleV1>({ key: 'model-info', version: 1 }, schemaV1));
    const validator = reg.get<SampleV1>('model-info', 1);
    const parsed = validator.parse({ schemaVersion: 1, name: 'gpt' });
    expect(parsed.name).toBe('gpt');
  });

  it('get on an unknown schema throws NO_VALIDATOR', () => {
    const reg = createValidatorRegistry();
    expect(() => reg.get('metadata', 1)).toThrowError(ValidatorRegistryError);
  });

  it('safeParse returns an err Result with SHAPE_INVALID on bad input', () => {
    const reg = createValidatorRegistry();
    reg.register(zodValidator<SampleV1>({ key: 'model-info', version: 1 }, schemaV1));
    const validator = reg.get<SampleV1>('model-info', 1);
    const result = validator.safeParse({ schemaVersion: 1 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('SHAPE_INVALID');
  });

  it('latestVersion returns the max registered version', () => {
    const reg = createValidatorRegistry();
    reg.register(zodValidator<SampleV1>({ key: 'model-info', version: 1 }, schemaV1));
    reg.register(
      zodValidator({ key: 'model-info', version: 3 }, z.object({ schemaVersion: z.literal(3) })),
    );
    expect(reg.latestVersion('model-info')).toBe(3);
    expect(reg.has('model-info', 3)).toBe(true);
    expect(reg.has('model-info', 2)).toBe(false);
  });
});
