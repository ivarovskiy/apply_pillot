import type {
  AddCertificationDto,
  AddEducationDto,
  AddExperienceDto,
  AddSkillDto,
  AnalyzeMatchDto,
  ApiError,
  ApplicationDetailDto,
  ApplicationDto,
  ApplicationEventDto,
  ApplicationStatus,
  AuthResponseDto,
  AuthTokensDto,
  CertificationDto,
  CreateApplicationDto,
  CreateUserClaimDto,
  UpdateApplicationStatusDto,
  DocumentDownloadDto,
  DocumentDto,
  DocumentVersionDto,
  EducationDto,
  ExperienceDto,
  GenerateCoverLetterDocumentDto,
  GenerateResumeDocumentDto,
  HealthDto,
  ImportVacancyDto,
  JobAccepted,
  JobStatusDto,
  LoginDto,
  MatchResultDto,
  MeDto,
  ProfileDto,
  RegisterDto,
  RenderDocumentDto,
  RenderDocumentResponseDto,
  ResumeDto,
  ResumeParseStatusDto,
  SkillDto,
  UpdateProfileDto,
  UploadResumeDto,
  UploadResumeResponseDto,
  UserClaimDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from './errors';
import type { TokenStore } from './token-store';

export interface ApiClient {
  getHealth(): Promise<HealthDto>;
  register(dto: RegisterDto): Promise<AuthResponseDto>;
  login(dto: LoginDto): Promise<AuthResponseDto>;
  logout(): Promise<void>;
  me(): Promise<MeDto>;
  getProfile(): Promise<ProfileDto>;
  updateProfile(dto: UpdateProfileDto): Promise<ProfileDto>;
  addProfileSkill(dto: AddSkillDto): Promise<SkillDto>;
  addProfileExperience(dto: AddExperienceDto): Promise<ExperienceDto>;
  addProfileEducation(dto: AddEducationDto): Promise<EducationDto>;
  addProfileCertification(dto: AddCertificationDto): Promise<CertificationDto>;
  deleteProfileSkill(id: string): Promise<void>;
  deleteProfileExperience(id: string): Promise<void>;
  deleteProfileEducation(id: string): Promise<void>;
  deleteProfileCertification(id: string): Promise<void>;
  createResumeUpload(dto: UploadResumeDto): Promise<UploadResumeResponseDto>;
  listResumes(): Promise<ResumeDto[]>;
  archiveResume(id: string): Promise<void>;
  getResume(id: string): Promise<ResumeDto>;
  parseResume(id: string): Promise<JobAccepted | ResumeParseStatusDto>;
  getResumeParseStatus(id: string): Promise<ResumeParseStatusDto>;
  getJob(id: string): Promise<JobStatusDto>;
  importVacancy(dto: ImportVacancyDto): Promise<VacancyDto>;
  listVacancies(): Promise<VacancyDto[]>;
  archiveVacancy(id: string): Promise<void>;
  getVacancy(id: string): Promise<VacancyDto>;
  extractVacancyRequirements(id: string): Promise<JobAccepted | VacancyDto>;
  analyzeMatch(dto: AnalyzeMatchDto): Promise<JobAccepted | MatchResultDto>;
  listMatches(): Promise<MatchResultDto[]>;
  getMatch(id: string): Promise<MatchResultDto>;
  getLatestMatchForVacancy(vacancyId: string): Promise<MatchResultDto>;
  archiveMatch(id: string): Promise<void>;
  listDocuments(): Promise<DocumentDto[]>;
  getDocument(id: string): Promise<DocumentDto>;
  archiveDocument(id: string): Promise<void>;
  getDocumentVersion(versionId: string): Promise<DocumentVersionDto>;
  generateResumeDocument(dto: GenerateResumeDocumentDto): Promise<DocumentVersionDto>;
  generateCoverLetterDocument(dto: GenerateCoverLetterDocumentDto): Promise<DocumentVersionDto>;
  approveDocumentVersion(versionId: string): Promise<DocumentVersionDto>;
  renderDocumentVersion(
    versionId: string,
    dto: RenderDocumentDto,
  ): Promise<RenderDocumentResponseDto>;
  downloadDocumentVersion(versionId: string): Promise<DocumentDownloadDto>;
  listUserClaims(): Promise<UserClaimDto[]>;
  createUserClaim(dto: CreateUserClaimDto): Promise<UserClaimDto>;
  deleteUserClaim(id: string): Promise<void>;
  createApplication(dto: CreateApplicationDto): Promise<ApplicationDto>;
  listApplications(params?: {
    status?: ApplicationStatus;
    vacancyId?: string;
  }): Promise<ApplicationDto[]>;
  getApplication(id: string): Promise<ApplicationDetailDto>;
  updateApplicationStatus(id: string, dto: UpdateApplicationStatusDto): Promise<ApplicationDto>;
  listApplicationEvents(id: string): Promise<ApplicationEventDto[]>;
  archiveApplication(id: string): Promise<void>;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
}

/**
 * Typed API client. When a TokenStore is supplied it attaches
 * `Authorization: Bearer <accessToken>` to authenticated requests and, on a 401,
 * transparently tries one refresh (token-in-body contract) before failing.
 */
export function createApiClient(baseUrl: string, tokenStore?: TokenStore): ApiClient {
  function buildInit(opts: RequestOptions): RequestInit {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const accessToken = tokenStore?.getAccessToken();
    if (opts.auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    };
  }

  async function tryRefresh(): Promise<boolean> {
    const refreshToken = tokenStore?.getRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) {
        tokenStore?.clear();
        return false;
      }
      tokenStore?.setSession((await res.json()) as AuthTokensDto);
      return true;
    } catch {
      return false;
    }
  }

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const send = async (): Promise<Response> => {
      try {
        return await fetch(`${baseUrl}${path}`, buildInit(opts));
      } catch {
        throw new ApiClientError(0, 'NETWORK_ERROR', 'Failed to reach the API');
      }
    };

    let response = await send();
    if (response.status === 401 && opts.auth && tokenStore?.getRefreshToken()) {
      if (await tryRefresh()) response = await send();
    }

    const text = await response.text();
    let body: unknown;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = undefined;
      }
    }

    if (!response.ok) {
      const envelope = body as Partial<ApiError> | undefined;
      if (envelope?.error) {
        const { status, code, message, traceId } = envelope.error;
        throw new ApiClientError(status, code, message, traceId);
      }
      throw new ApiClientError(
        response.status,
        'HTTP_ERROR',
        response.statusText || 'Request failed',
      );
    }

    return body as T;
  }

  return {
    getHealth: () => request<HealthDto>('/health'),
    register: (dto) => request<AuthResponseDto>('/auth/register', { method: 'POST', body: dto }),
    login: (dto) => request<AuthResponseDto>('/auth/login', { method: 'POST', body: dto }),
    logout: async () => {
      const refreshToken = tokenStore?.getRefreshToken();
      if (!refreshToken) return;
      try {
        await request<void>('/auth/logout', { method: 'POST', body: { refreshToken } });
      } catch {
        // Logout is best-effort; the local session is cleared regardless by the caller.
      }
    },
    me: () => request<MeDto>('/auth/me', { auth: true }),
    getProfile: () => request<ProfileDto>('/profile', { auth: true }),
    updateProfile: (dto) =>
      request<ProfileDto>('/profile', { method: 'PUT', body: dto, auth: true }),
    addProfileSkill: (dto) =>
      request<SkillDto>('/profile/skills', { method: 'POST', body: dto, auth: true }),
    addProfileExperience: (dto) =>
      request<ExperienceDto>('/profile/experience', { method: 'POST', body: dto, auth: true }),
    addProfileEducation: (dto) =>
      request<EducationDto>('/profile/education', { method: 'POST', body: dto, auth: true }),
    addProfileCertification: (dto) =>
      request<CertificationDto>('/profile/certifications', {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    deleteProfileSkill: (id) =>
      request<void>(`/profile/skills/${id}`, { method: 'DELETE', auth: true }),
    deleteProfileExperience: (id) =>
      request<void>(`/profile/experience/${id}`, { method: 'DELETE', auth: true }),
    deleteProfileEducation: (id) =>
      request<void>(`/profile/education/${id}`, { method: 'DELETE', auth: true }),
    deleteProfileCertification: (id) =>
      request<void>(`/profile/certifications/${id}`, { method: 'DELETE', auth: true }),
    createResumeUpload: (dto) =>
      request<UploadResumeResponseDto>('/resumes/upload', {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    listResumes: () => request<ResumeDto[]>('/resumes', { auth: true }),
    archiveResume: (id) => request<void>(`/resumes/${id}`, { method: 'DELETE', auth: true }),
    getResume: (id) => request<ResumeDto>(`/resumes/${id}`, { auth: true }),
    parseResume: (id) =>
      request<JobAccepted | ResumeParseStatusDto>(`/resumes/${id}/parse`, {
        method: 'POST',
        auth: true,
      }),
    getResumeParseStatus: (id) =>
      request<ResumeParseStatusDto>(`/resumes/${id}/parse-status`, { auth: true }),
    getJob: (id) => request<JobStatusDto>(`/jobs/${id}`, { auth: true }),
    importVacancy: (dto) =>
      request<VacancyDto>('/vacancies/import', { method: 'POST', body: dto, auth: true }),
    listVacancies: () => request<VacancyDto[]>('/vacancies', { auth: true }),
    archiveVacancy: (id) => request<void>(`/vacancies/${id}`, { method: 'DELETE', auth: true }),
    getVacancy: (id) => request<VacancyDto>(`/vacancies/${id}`, { auth: true }),
    extractVacancyRequirements: (id) =>
      request<JobAccepted | VacancyDto>(`/vacancies/${id}/extract-requirements`, {
        method: 'POST',
        auth: true,
      }),
    analyzeMatch: (dto) =>
      request<JobAccepted | MatchResultDto>('/matches/analyze', {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    listMatches: () => request<MatchResultDto[]>('/matches', { auth: true }),
    getMatch: (id) => request<MatchResultDto>(`/matches/${id}`, { auth: true }),
    getLatestMatchForVacancy: (vacancyId) =>
      request<MatchResultDto>(`/vacancies/${vacancyId}/matches/latest`, { auth: true }),
    archiveMatch: (id) => request<void>(`/matches/${id}`, { method: 'DELETE', auth: true }),
    listDocuments: () => request<DocumentDto[]>('/documents', { auth: true }),
    getDocument: (id) => request<DocumentDto>(`/documents/${id}`, { auth: true }),
    archiveDocument: (id) => request<void>(`/documents/${id}`, { method: 'DELETE', auth: true }),
    getDocumentVersion: (versionId) =>
      request<DocumentVersionDto>(`/documents/versions/${versionId}`, { auth: true }),
    generateResumeDocument: (dto) =>
      request<DocumentVersionDto>('/documents/generate/resume', {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    generateCoverLetterDocument: (dto) =>
      request<DocumentVersionDto>('/documents/generate/cover-letter', {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    approveDocumentVersion: (versionId) =>
      request<DocumentVersionDto>(`/documents/versions/${versionId}/approve`, {
        method: 'POST',
        auth: true,
      }),
    renderDocumentVersion: (versionId, dto) =>
      request<RenderDocumentResponseDto>(`/documents/versions/${versionId}/render`, {
        method: 'POST',
        body: dto,
        auth: true,
      }),
    downloadDocumentVersion: (versionId) =>
      request<DocumentDownloadDto>(`/documents/versions/${versionId}/download`, { auth: true }),
    listUserClaims: () => request<UserClaimDto[]>('/user-claims', { auth: true }),
    createUserClaim: (dto) =>
      request<UserClaimDto>('/user-claims', { method: 'POST', body: dto, auth: true }),
    deleteUserClaim: (id) => request<void>(`/user-claims/${id}`, { method: 'DELETE', auth: true }),
    createApplication: (dto) =>
      request<ApplicationDto>('/applications', { method: 'POST', body: dto, auth: true }),
    listApplications: (params) => {
      const query = new URLSearchParams();
      if (params?.status) query.set('status', params.status);
      if (params?.vacancyId) query.set('vacancyId', params.vacancyId);
      const suffix = query.toString() ? `?${query.toString()}` : '';
      return request<ApplicationDto[]>(`/applications${suffix}`, { auth: true });
    },
    getApplication: (id) => request<ApplicationDetailDto>(`/applications/${id}`, { auth: true }),
    updateApplicationStatus: (id, dto) =>
      request<ApplicationDto>(`/applications/${id}/status`, {
        method: 'PATCH',
        body: dto,
        auth: true,
      }),
    listApplicationEvents: (id) =>
      request<ApplicationEventDto[]>(`/applications/${id}/events`, { auth: true }),
    archiveApplication: (id) =>
      request<void>(`/applications/${id}`, { method: 'DELETE', auth: true }),
  };
}
