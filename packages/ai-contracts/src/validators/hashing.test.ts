import { describe, it, expect } from 'vitest';
import { canonicalize, hashCanonical, sha256Hex } from './hashing';

describe('canonical hashing', () => {
  it('canonicalize is key-order independent', () => {
    expect(canonicalize({ a: 1, b: 2 })).toBe(canonicalize({ b: 2, a: 1 }));
  });

  it('nested objects are sorted deterministically', () => {
    expect(canonicalize({ x: { c: 3, a: 1 } })).toBe(canonicalize({ x: { a: 1, c: 3 } }));
  });

  it('arrays preserve order', () => {
    expect(canonicalize([1, 2, 3])).not.toBe(canonicalize([3, 2, 1]));
  });

  it('serializes bigint as string (no throw)', () => {
    expect(canonicalize({ costMicros: 10n })).toBe('{"costMicros":"10"}');
  });

  it('hashCanonical is deterministic and prefixed', () => {
    const h1 = hashCanonical({ a: 1, b: 2 });
    const h2 = hashCanonical({ b: 2, a: 1 });
    expect(h1).toBe(h2);
    expect(h1.startsWith('sha256:')).toBe(true);
  });

  it('different content yields a different hash', () => {
    expect(hashCanonical({ a: 1 })).not.toBe(hashCanonical({ a: 2 }));
  });

  it('sha256Hex matches the known empty-string vector', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
});
