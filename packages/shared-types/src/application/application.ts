import { z } from 'zod';
import { ApplicationEventType, ApplicationStatus } from '../enums/application';

export const CreateApplicationSchema = z
  .object({
    vacancyId: z.string().uuid(),
    resumeVersionId: z.string().uuid().nullish(),
    coverLetterVersionId: z.string().uuid().nullish(),
    notes: z.string().max(5000).nullish(),
  })
  .strict();
export type CreateApplicationDto = z.infer<typeof CreateApplicationSchema>;

export const UpdateApplicationStatusSchema = z
  .object({
    status: ApplicationStatus,
    note: z.string().max(5000).nullish(),
  })
  .strict();
export type UpdateApplicationStatusDto = z.infer<typeof UpdateApplicationStatusSchema>;

export interface ApplicationDto {
  id: string;
  vacancyId: string;
  resumeVersionId: string | null;
  coverLetterVersionId: string | null;
  currentStatus: z.infer<typeof ApplicationStatus>;
  appliedAt: string | null;
  notes: string | null;
  createdAt: string;
}

export interface ApplicationVersionSummary {
  id: string;
  type: string;
  version: number;
  status: string;
  verificationStatus: string;
}

export interface ApplicationDetailDto extends ApplicationDto {
  vacancy: { id: string; title: string | null; company: string | null };
  resumeVersion: ApplicationVersionSummary | null;
  coverLetterVersion: ApplicationVersionSummary | null;
  submissionSnapshot: unknown | null;
}

export interface ApplicationEventDto {
  id: string;
  type: z.infer<typeof ApplicationEventType>;
  fromStatus: z.infer<typeof ApplicationStatus> | null;
  toStatus: z.infer<typeof ApplicationStatus> | null;
  note: string | null;
  metadata: unknown | null;
  occurredAt: string;
}
