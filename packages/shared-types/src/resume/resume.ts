import { z } from 'zod';

export type ResumeStatus = 'UPLOAD_PENDING' | 'UPLOADED' | 'PARSING' | 'PARSED' | 'PARSE_FAILED';

export const RESUME_CONTENT_TYPES = {
  PDF: 'application/pdf',
  DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;

export const UploadResumeSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.enum([RESUME_CONTENT_TYPES.PDF, RESUME_CONTENT_TYPES.DOCX] as const),
  size: z.number().int().positive(),
  contentHash: z
    .string()
    .regex(/^sha256:[a-f0-9]{64}$/)
    .optional(),
});
export type UploadResumeDto = z.infer<typeof UploadResumeSchema>;

export interface ResumeUploadTargetDto {
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: string;
}

export interface UploadResumeResponseDto {
  resumeId: string;
  status: ResumeStatus;
  upload: ResumeUploadTargetDto;
}

// ── parsed resume content (resume-parsed@v1) ──
// Single source of truth: the zod schema below. The ai-contracts validator
// wraps it; the type is inferred so backend + frontend stay aligned.
export const ResumeCandidateSchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  location: z.string().nullable(),
  links: z.array(z.string()),
});

export const ResumeSkillSchema = z.object({
  name: z.string(),
  category: z.string().nullable(),
  level: z.string().nullable(),
});

export const ResumeExperienceSchema = z.object({
  company: z.string().nullable(),
  title: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  bullets: z.array(z.string()),
});

export const ResumeEducationSchema = z.object({
  institution: z.string().nullable(),
  degree: z.string().nullable(),
  field: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
});

export const ResumeCertificationSchema = z.object({
  name: z.string(),
  issuer: z.string().nullable(),
  issuedAt: z.string().nullable(),
});

export const ResumeFactSchema = z.object({
  id: z.string(),
  type: z.string(),
  text: z.string(),
  confidence: z.number().min(0).max(1),
  source: z.string(),
});

export const ResumeParsedV1Schema = z.object({
  schemaVersion: z.literal(1),
  source: z.enum(['stub', 'openai']),
  candidate: ResumeCandidateSchema,
  summary: z.string().nullable(),
  skills: z.array(ResumeSkillSchema),
  experience: z.array(ResumeExperienceSchema),
  education: z.array(ResumeEducationSchema),
  certifications: z.array(ResumeCertificationSchema),
  facts: z.array(ResumeFactSchema),
});
export type ParsedResumeContent = z.infer<typeof ResumeParsedV1Schema>;
export type ParsedResumeFact = z.infer<typeof ResumeFactSchema>;

export interface ResumeDto {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  contentHash: string | null;
  status: ResumeStatus;
  parsedContent: ParsedResumeContent | null;
  createdAt: string;
}

export interface ResumeParseStatusDto {
  resumeId: string;
  status: ResumeStatus;
  jobId: string | null;
  factsCount: number | null;
}
