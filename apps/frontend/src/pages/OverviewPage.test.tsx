import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type {
  ApplicationDto,
  DocumentDto,
  ProfileDto,
  ResumeDto,
  VacancyDto,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { EMPTY_PROFILE, FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { OverviewPage } from './OverviewPage';

const profileWith: ProfileDto = { ...EMPTY_PROFILE, headline: 'Senior Engineer' };

const parsedResume: ResumeDto = {
  id: 'r1',
  originalName: 'cv.pdf',
  contentType: 'application/pdf',
  sizeBytes: 1,
  contentHash: null,
  status: 'PARSED',
  parsedContent: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const normalized: VacancyNormalizedV1 = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Eng',
  company: null,
  location: null,
  requirements: [],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};
const normalizedVacancy: VacancyDto = {
  id: 'v1',
  title: 'Eng',
  company: null,
  location: null,
  url: null,
  sourceType: 'PASTE',
  requirementsCount: 0,
  normalized,
  userState: 'SAVED',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const approvedDoc: DocumentDto = {
  id: 'd1',
  type: 'RESUME',
  vacancyId: 'v1',
  matchResultId: 'm1',
  generationMode: 'AGGRESSIVE_GROUNDED',
  currentVersionId: 'ver1',
  approvedVersionId: 'ver1',
  versions: [
    {
      id: 'ver1',
      version: 1,
      status: 'APPROVED',
      verificationStatus: 'VERIFIED',
      unverifiedClaimCount: 0,
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T00:00:00.000Z',
};

const application = { id: 'a1', currentStatus: 'READY' } as ApplicationDto;
const match = {} as never;

function makeApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return makeFakeApi({
    getProfile: vi.fn().mockResolvedValue(EMPTY_PROFILE),
    listResumes: vi.fn().mockResolvedValue([]),
    listVacancies: vi.fn().mockResolvedValue([]),
    listMatches: vi.fn().mockResolvedValue([]),
    listDocuments: vi.fn().mockResolvedValue([]),
    listApplications: vi.fn().mockResolvedValue([]),
    ...overrides,
  });
}

function renderOverview(api: ApiClient) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <OverviewPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('OverviewPage', () => {
  it('loads all required resources', async () => {
    const api = makeApi();
    renderOverview(api);
    await screen.findByTestId('card-profile');
    expect(api.getProfile).toHaveBeenCalled();
    expect(api.listResumes).toHaveBeenCalled();
    expect(api.listVacancies).toHaveBeenCalled();
    expect(api.listMatches).toHaveBeenCalled();
    expect(api.listDocuments).toHaveBeenCalled();
    expect(api.listApplications).toHaveBeenCalled();
  });

  it('labels the overview region with its heading', async () => {
    renderOverview(makeApi());
    expect(await screen.findByRole('region', { name: 'Overview' })).toBeInTheDocument();
  });

  it('shows all six status cards', async () => {
    renderOverview(makeApi());
    for (const name of [
      'profile',
      'resumes',
      'vacancies',
      'matches',
      'documents',
      'applications',
    ]) {
      expect(await screen.findByTestId(`card-${name}`)).toBeInTheDocument();
    }
  });

  it('recommends completing the profile when it is empty', async () => {
    renderOverview(makeApi());
    expect(
      within(await screen.findByTestId('next-step')).getByText('Complete your profile'),
    ).toBeInTheDocument();
  });

  it('recommends parsing a resume when none is parsed', async () => {
    renderOverview(makeApi({ getProfile: vi.fn().mockResolvedValue(profileWith) }));
    expect(
      within(await screen.findByTestId('next-step')).getByText('Upload and parse a resume'),
    ).toBeInTheDocument();
  });

  it('recommends extracting a vacancy when none is normalized', async () => {
    renderOverview(
      makeApi({
        getProfile: vi.fn().mockResolvedValue(profileWith),
        listResumes: vi.fn().mockResolvedValue([parsedResume]),
      }),
    );
    expect(
      within(await screen.findByTestId('next-step')).getByText(
        'Import a vacancy and extract requirements',
      ),
    ).toBeInTheDocument();
  });

  it('recommends running match analysis when there are no matches', async () => {
    renderOverview(
      makeApi({
        getProfile: vi.fn().mockResolvedValue(profileWith),
        listResumes: vi.fn().mockResolvedValue([parsedResume]),
        listVacancies: vi.fn().mockResolvedValue([normalizedVacancy]),
      }),
    );
    expect(
      within(await screen.findByTestId('next-step')).getByText('Run match analysis'),
    ).toBeInTheDocument();
  });

  it('recommends generating documents when there are matches but no approved documents', async () => {
    renderOverview(
      makeApi({
        getProfile: vi.fn().mockResolvedValue(profileWith),
        listResumes: vi.fn().mockResolvedValue([parsedResume]),
        listVacancies: vi.fn().mockResolvedValue([normalizedVacancy]),
        listMatches: vi.fn().mockResolvedValue([match]),
      }),
    );
    expect(
      within(await screen.findByTestId('next-step')).getByText('Generate and approve documents'),
    ).toBeInTheDocument();
  });

  it('recommends tracking an application when approved documents exist but no applications', async () => {
    renderOverview(
      makeApi({
        getProfile: vi.fn().mockResolvedValue(profileWith),
        listResumes: vi.fn().mockResolvedValue([parsedResume]),
        listVacancies: vi.fn().mockResolvedValue([normalizedVacancy]),
        listMatches: vi.fn().mockResolvedValue([match]),
        listDocuments: vi.fn().mockResolvedValue([approvedDoc]),
      }),
    );
    expect(
      within(await screen.findByTestId('next-step')).getByText('Track your first application'),
    ).toBeInTheDocument();
  });

  it('reports MVP flow complete when everything is done', async () => {
    renderOverview(
      makeApi({
        getProfile: vi.fn().mockResolvedValue(profileWith),
        listResumes: vi.fn().mockResolvedValue([parsedResume]),
        listVacancies: vi.fn().mockResolvedValue([normalizedVacancy]),
        listMatches: vi.fn().mockResolvedValue([match]),
        listDocuments: vi.fn().mockResolvedValue([approvedDoc]),
        listApplications: vi.fn().mockResolvedValue([application]),
      }),
    );
    expect(
      within(await screen.findByTestId('next-step')).getByText('MVP flow complete'),
    ).toBeInTheDocument();
  });

  it('states the honest Phase-1 note (manual intake, no auto-apply)', async () => {
    renderOverview(makeApi());
    expect(await screen.findByText(/never auto-applies/i)).toBeInTheDocument();
  });

  it('shows an error with retry and refetches when loading fails', async () => {
    const getProfile = vi
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValue(EMPTY_PROFILE);
    renderOverview(makeApi({ getProfile }));

    const retry = await screen.findByRole('button', { name: 'Retry' });
    fireEvent.click(retry);

    expect(await screen.findByTestId('card-profile')).toBeInTheDocument();
    expect(getProfile).toHaveBeenCalledTimes(2);
  });

  it('points the profile card CTA at /app/profile', async () => {
    renderOverview(makeApi());
    const card = within(await screen.findByTestId('card-profile'));
    expect(card.getByRole('link', { name: 'Go to Profile' })).toHaveAttribute(
      'href',
      '/app/profile',
    );
  });

  it('protects /app/overview for unauthenticated users (via App routing)', async () => {
    render(
      <MemoryRouter initialEntries={['/app/overview']}>
        <AuthProvider api={makeApi()} tokenStore={createMemoryTokenStore()}>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('keeps the Overview nav link active on /app/overview', async () => {
    const store = createMemoryTokenStore();
    store.setSession(FAKE_AUTH_RESPONSE.tokens);
    render(
      <MemoryRouter initialEntries={['/app/overview']}>
        <AuthProvider api={makeApi()} tokenStore={store}>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
