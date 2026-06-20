import type {
  ApplicationDto,
  DocumentDto,
  ProfileDto,
  ResumeDto,
  VacancyDto,
} from '@applypilot/shared-types';

export interface OverviewStats {
  profileComplete: boolean;
  uploadedResumes: number;
  parsedResumes: number;
  importedVacancies: number;
  normalizedVacancies: number;
  matches: number;
  documents: number;
  approvedDocuments: number;
  applications: number;
  submittedApplications: number;
}

export type NextStepKey =
  | 'next.profile'
  | 'next.resume'
  | 'next.vacancy'
  | 'next.match'
  | 'next.documents'
  | 'next.application'
  | 'next.done';

export interface NextStep {
  key: NextStepKey;
  to: string;
}

export function isProfileComplete(profile: ProfileDto): boolean {
  return Boolean(
    profile.headline ||
    profile.summary ||
    profile.location ||
    profile.skills.length ||
    profile.experiences.length,
  );
}

export function computeStats(input: {
  profile: ProfileDto;
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  matches: number;
  documents: DocumentDto[];
  applications: ApplicationDto[];
}): OverviewStats {
  const approvedDocuments = input.documents.filter(
    (d) => d.approvedVersionId !== null || d.versions.some((v) => v.status === 'APPROVED'),
  ).length;
  return {
    profileComplete: isProfileComplete(input.profile),
    uploadedResumes: input.resumes.length,
    parsedResumes: input.resumes.filter((r) => r.status === 'PARSED').length,
    importedVacancies: input.vacancies.length,
    normalizedVacancies: input.vacancies.filter((v) => v.normalized).length,
    matches: input.matches,
    documents: input.documents.length,
    approvedDocuments,
    applications: input.applications.length,
    submittedApplications: input.applications.filter((a) => a.currentStatus === 'SUBMITTED').length,
  };
}

/** The single most useful next action, in dependency order. */
export function computeNextStep(stats: OverviewStats): NextStep {
  if (!stats.profileComplete) return { key: 'next.profile', to: '/app/profile' };
  if (stats.parsedResumes === 0) return { key: 'next.resume', to: '/app/resumes' };
  if (stats.normalizedVacancies === 0) return { key: 'next.vacancy', to: '/app/vacancies' };
  if (stats.matches === 0) return { key: 'next.match', to: '/app/matches' };
  if (stats.approvedDocuments === 0) return { key: 'next.documents', to: '/app/documents' };
  if (stats.applications === 0) return { key: 'next.application', to: '/app/applications' };
  return { key: 'next.done', to: '/app/applications' };
}
