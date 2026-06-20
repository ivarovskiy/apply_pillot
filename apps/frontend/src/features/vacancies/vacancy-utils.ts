import type { VacancyNormalizedV1 } from '@applypilot/shared-types';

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

export interface RequirementsSummary {
  total: number;
  mustHave: number;
  optional: number;
  byType: Record<string, number>;
  responsibilities: number;
  benefits: number;
}

export function summarizeRequirements(normalized: VacancyNormalizedV1): RequirementsSummary {
  const total = normalized.requirements.length;
  const mustHave = normalized.requirements.filter((r) => r.mustHave).length;
  const byType: Record<string, number> = {};
  for (const requirement of normalized.requirements) {
    byType[requirement.type] = (byType[requirement.type] ?? 0) + 1;
  }
  return {
    total,
    mustHave,
    optional: total - mustHave,
    byType,
    responsibilities: normalized.responsibilities.length,
    benefits: normalized.benefits.length,
  };
}
