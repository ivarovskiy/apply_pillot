import { vi } from 'vitest';
import type { ProfileDto } from '@applypilot/shared-types';
import type { ApiClient } from '../lib/api-client';

export const FAKE_AUTH_RESPONSE = {
  user: { id: 'u1', email: 'user@test.local' },
  tokens: { accessToken: 'a', accessExpiresAt: 'x', refreshToken: 'r', refreshExpiresAt: 'y' },
};

export const FAKE_ME = { id: 'u1', email: 'user@test.local', createdAt: 'z' };

export const EMPTY_PROFILE: ProfileDto = {
  headline: null,
  summary: null,
  location: null,
  links: null,
  skills: [],
  experiences: [],
  educations: [],
  certifications: [],
};

/** Full ApiClient stub with sensible defaults; override per test. Keeps test files in
 *  sync as the client grows (one place to extend per stage). */
export function makeFakeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return {
    getHealth: vi.fn().mockResolvedValue({ status: 'ok', db: 'ok', redis: 'ok', version: '0.0.0' }),
    register: vi.fn().mockResolvedValue(FAKE_AUTH_RESPONSE),
    login: vi.fn().mockResolvedValue(FAKE_AUTH_RESPONSE),
    logout: vi.fn().mockResolvedValue(undefined),
    me: vi.fn().mockResolvedValue(FAKE_ME),
    getProfile: vi.fn().mockResolvedValue(EMPTY_PROFILE),
    updateProfile: vi.fn().mockResolvedValue(EMPTY_PROFILE),
    addProfileSkill: vi
      .fn()
      .mockResolvedValue({ id: 's1', name: 'x', level: null, category: null }),
    addProfileExperience: vi.fn().mockResolvedValue({}),
    addProfileEducation: vi.fn().mockResolvedValue({}),
    addProfileCertification: vi.fn().mockResolvedValue({}),
    deleteProfileSkill: vi.fn().mockResolvedValue(undefined),
    deleteProfileExperience: vi.fn().mockResolvedValue(undefined),
    deleteProfileEducation: vi.fn().mockResolvedValue(undefined),
    deleteProfileCertification: vi.fn().mockResolvedValue(undefined),
    createResumeUpload: vi.fn(),
    listResumes: vi.fn().mockResolvedValue([]),
    archiveResume: vi.fn().mockResolvedValue(undefined),
    getResume: vi.fn(),
    parseResume: vi.fn(),
    getResumeParseStatus: vi.fn(),
    getJob: vi.fn(),
    importVacancy: vi.fn(),
    listVacancies: vi.fn().mockResolvedValue([]),
    archiveVacancy: vi.fn().mockResolvedValue(undefined),
    getVacancy: vi.fn(),
    extractVacancyRequirements: vi.fn(),
    analyzeMatch: vi.fn(),
    listMatches: vi.fn().mockResolvedValue([]),
    getMatch: vi.fn(),
    getLatestMatchForVacancy: vi.fn(),
    archiveMatch: vi.fn().mockResolvedValue(undefined),
    listDocuments: vi.fn().mockResolvedValue([]),
    getDocument: vi.fn(),
    archiveDocument: vi.fn().mockResolvedValue(undefined),
    getDocumentVersion: vi.fn(),
    generateResumeDocument: vi.fn(),
    generateCoverLetterDocument: vi.fn(),
    approveDocumentVersion: vi.fn(),
    renderDocumentVersion: vi.fn(),
    downloadDocumentVersion: vi.fn(),
    listUserClaims: vi.fn().mockResolvedValue([]),
    createUserClaim: vi.fn(),
    deleteUserClaim: vi.fn().mockResolvedValue(undefined),
    createApplication: vi.fn(),
    listApplications: vi.fn().mockResolvedValue([]),
    getApplication: vi.fn(),
    updateApplicationStatus: vi.fn(),
    listApplicationEvents: vi.fn().mockResolvedValue([]),
    archiveApplication: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}
