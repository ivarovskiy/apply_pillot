import type { SchemaKey } from './schema-version';

/**
 * Single-step, in-memory upcaster (to === from + 1). The registry composes
 * these into a chain stored→latest at read time. Stored blobs are never rewritten.
 */
export interface Upcaster {
  readonly key: SchemaKey;
  readonly from: number;
  readonly to: number;
  upcast(input: unknown): unknown;
}
