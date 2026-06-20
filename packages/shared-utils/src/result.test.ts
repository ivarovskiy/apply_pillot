import { describe, it, expect } from 'vitest';
import { ok, err, isOk, isErr } from './result';
import { assertNever, isDefined } from './assert';

describe('Result', () => {
  it('ok wraps a value', () => {
    const r = ok(5);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe(5);
  });

  it('err wraps an error', () => {
    const r = err('bad');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toBe('bad');
  });

  it('isOk / isErr narrow correctly', () => {
    expect(isOk(ok(1))).toBe(true);
    expect(isErr(err('x'))).toBe(true);
    expect(isOk(err('x'))).toBe(false);
  });
});

describe('assert helpers', () => {
  it('assertNever throws', () => {
    expect(() => assertNever('x' as never)).toThrow();
  });

  it('isDefined treats 0 and "" as defined; null/undefined as not', () => {
    expect(isDefined(0)).toBe(true);
    expect(isDefined('')).toBe(true);
    expect(isDefined(null)).toBe(false);
    expect(isDefined(undefined)).toBe(false);
  });
});
