import { z } from 'zod';

export type VacancySourceType = 'PASTE' | 'URL';
export type UserVacancyState = 'SAVED' | 'INTERESTED' | 'HIDDEN' | 'ARCHIVED';

const PasteImportSchema = z
  .object({
    sourceType: z.literal('PASTE'),
    raw: z.string().min(20).max(50000),
  })
  .strict();

const UrlImportSchema = z
  .object({
    sourceType: z.literal('URL'),
    url: z
      .string()
      .url()
      .refine((u) => /^https?:\/\//i.test(u), 'URL must be http(s)'),
  })
  .strict();

// .strict() on each branch rejects passing both raw and url together.
export const ImportVacancySchema = z.discriminatedUnion('sourceType', [
  PasteImportSchema,
  UrlImportSchema,
]);
export type ImportVacancyDto = z.infer<typeof ImportVacancySchema>;

export interface VacancyDto {
  id: string;
  title: string | null;
  company: string | null;
  location: string | null;
  url: string | null;
  sourceType: VacancySourceType;
  requirementsCount: number | null;
  // Read-only exposure of the already-extracted normalized requirements (null until extracted).
  normalized: VacancyNormalizedV1 | null;
  userState: UserVacancyState;
  createdAt: string;
}

// ── normalized vacancy (vacancy-normalized@v1) ──
export const VACANCY_REQUIREMENT_TYPES = [
  'SKILL',
  'EXPERIENCE',
  'EDUCATION',
  'CERTIFICATION',
  'LANGUAGE',
  'RESPONSIBILITY',
  'OTHER',
] as const;
export type VacancyRequirementType = (typeof VACANCY_REQUIREMENT_TYPES)[number];

export const VacancyRequirementSchema = z.object({
  id: z.string(),
  type: z.enum(VACANCY_REQUIREMENT_TYPES),
  text: z.string(),
  mustHave: z.boolean(),
  weight: z.number().min(0).max(1),
  keywords: z.array(z.string()),
});

export const VacancyNormalizedV1Schema = z.object({
  schemaVersion: z.literal(1),
  source: z.enum(['stub', 'openai']),
  title: z.string().nullable(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  requirements: z.array(VacancyRequirementSchema),
  responsibilities: z.array(z.string()),
  benefits: z.array(z.string()),
  seniority: z.string().nullable(),
  employmentType: z.string().nullable(),
  remotePolicy: z.string().nullable(),
});
export type VacancyNormalizedV1 = z.infer<typeof VacancyNormalizedV1Schema>;

export interface VacancyExtractionStatusDto {
  vacancyId: string;
  normalized: boolean;
  jobId: string | null;
  requirementsCount: number | null;
}
