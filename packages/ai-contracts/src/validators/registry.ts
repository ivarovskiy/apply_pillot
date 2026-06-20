import type { z } from 'zod';
import { ok, err, type Result } from '@applypilot/shared-utils';
import type { JsonBlob, SchemaId, SchemaKey } from './schema-version';
import { ValidatorRegistryError, type ValidatorError } from './errors';

export interface Validator<T extends JsonBlob> {
  readonly id: SchemaId;
  parse(input: unknown): T;
  safeParse(input: unknown): Result<T, ValidatorError>;
}

/** Adapt a zod schema into a registry Validator. */
export function zodValidator<T extends JsonBlob>(id: SchemaId, schema: z.ZodType<T>): Validator<T> {
  return {
    id,
    parse: (input) => schema.parse(input),
    safeParse: (input) => {
      const result = schema.safeParse(input);
      if (result.success) return ok(result.data);
      return err({
        kind: 'SHAPE_INVALID',
        schema: { key: id.key, version: id.version },
        detail: result.error.message,
        quarantine: false,
      });
    },
  };
}

export interface ValidatorRegistry {
  register(validator: Validator<JsonBlob>): void;
  has(key: SchemaKey, version: number): boolean;
  get<T extends JsonBlob>(key: SchemaKey, version: number): Validator<T>;
  latestVersion(key: SchemaKey): number;
}

const compositeKey = (key: SchemaKey, version: number): string => `${key}@${version}`;

/** In-memory registry skeleton. Concrete schemas + upcasters register in Phase 1. */
export function createValidatorRegistry(): ValidatorRegistry {
  const store = new Map<string, Validator<JsonBlob>>();

  return {
    register(validator) {
      store.set(compositeKey(validator.id.key, validator.id.version), validator);
    },
    has(key, version) {
      return store.has(compositeKey(key, version));
    },
    get<T extends JsonBlob>(key: SchemaKey, version: number): Validator<T> {
      const found = store.get(compositeKey(key, version));
      if (!found) {
        throw new ValidatorRegistryError(
          'NO_VALIDATOR',
          `No validator registered for ${key}@${version}`,
        );
      }
      return found as Validator<T>;
    },
    latestVersion(key) {
      let max = -1;
      for (const validator of store.values()) {
        if (validator.id.key === key && validator.id.version > max) {
          max = validator.id.version;
        }
      }
      if (max === -1) {
        throw new ValidatorRegistryError('NO_VALIDATOR', `No validators registered for ${key}`);
      }
      return max;
    },
  };
}
