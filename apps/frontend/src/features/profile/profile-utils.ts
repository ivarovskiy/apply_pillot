/** First error message per field, from a zod `flatten().fieldErrors`. */
export function pickFirstErrors(
  fieldErrors: Record<string, string[] | undefined>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, messages] of Object.entries(fieldErrors)) {
    if (messages && messages[0]) out[key] = messages[0];
  }
  return out;
}

/** Trim a string, returning undefined when empty (so optional fields are omitted). */
export function trimmedOrUndefined(value: string): string | undefined {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** ISO datetime → YYYY-MM-DD for <input type="date"> and compact display. */
export function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}
