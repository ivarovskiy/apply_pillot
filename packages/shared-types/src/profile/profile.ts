import { z } from 'zod';

// ── request schemas ──
export const UpdateProfileSchema = z.object({
  headline: z.string().max(200).optional(),
  summary: z.string().max(5000).optional(),
  location: z.string().max(200).optional(),
  links: z.record(z.string(), z.string()).optional(),
});
export type UpdateProfileDto = z.infer<typeof UpdateProfileSchema>;

export const AddSkillSchema = z.object({
  name: z.string().min(1).max(100),
  level: z.string().max(50).optional(),
  category: z.string().max(100).optional(),
});
export type AddSkillDto = z.infer<typeof AddSkillSchema>;

export const AddExperienceSchema = z.object({
  company: z.string().min(1).max(200),
  title: z.string().min(1).max(200),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  bullets: z.array(z.string().max(2000)).max(50).default([]),
});
export type AddExperienceDto = z.infer<typeof AddExperienceSchema>;

export const AddEducationSchema = z.object({
  institution: z.string().min(1).max(200),
  degree: z.string().max(200).optional(),
  field: z.string().max(200).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});
export type AddEducationDto = z.infer<typeof AddEducationSchema>;

export const AddCertificationSchema = z.object({
  name: z.string().min(1).max(200),
  issuer: z.string().max(200).optional(),
  issuedAt: z.coerce.date().optional(),
});
export type AddCertificationDto = z.infer<typeof AddCertificationSchema>;

// ── response shapes ──
export interface SkillDto {
  id: string;
  name: string;
  level: string | null;
  category: string | null;
}

export interface ExperienceDto {
  id: string;
  company: string;
  title: string;
  startDate: string;
  endDate: string | null;
  bullets: string[];
}

export interface EducationDto {
  id: string;
  institution: string;
  degree: string | null;
  field: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface CertificationDto {
  id: string;
  name: string;
  issuer: string | null;
  issuedAt: string | null;
}

export interface ProfileDto {
  headline: string | null;
  summary: string | null;
  location: string | null;
  links: Record<string, string> | null;
  skills: SkillDto[];
  experiences: ExperienceDto[];
  educations: EducationDto[];
  certifications: CertificationDto[];
}
