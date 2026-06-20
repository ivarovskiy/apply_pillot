import { createHash } from 'node:crypto';

/**
 * Recursively sort object keys so logically-equal values serialize identically.
 * NOTE: array ordering and per-schema volatile-field exclusion are applied by
 * schema-specific canonicalizers in Phase 1; this base form sorts keys only.
 */
function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortValue);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortValue(obj[key]);
        return acc;
      }, {});
  }
  return value;
}

/** Deterministic, key-order-independent JSON serialization. */
export function canonicalize(value: unknown): string {
  return JSON.stringify(sortValue(value), (_key, v: unknown) =>
    typeof v === 'bigint' ? v.toString() : v,
  );
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

/** Content address: "sha256:" + hex digest of the canonical form. */
export function hashCanonical(value: unknown): string {
  return `sha256:${sha256Hex(canonicalize(value))}`;
}
