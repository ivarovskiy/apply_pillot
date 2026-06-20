/**
 * Exhaustiveness helper — call in the `default` branch of a switch over a
 * discriminated union so unhandled cases become compile-time errors.
 */
export function assertNever(value: never, message?: string): never {
  throw new Error(message ?? `Unexpected value: ${String(value)}`);
}

export const isDefined = <T>(value: T | null | undefined): value is T =>
  value !== null && value !== undefined;
