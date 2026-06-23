import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type {
  MatchAnalysisV1,
  MatchResultDto,
  ResumeDto,
  VacancyDto,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { MatchesPage } from './MatchesPage';

const normalized: VacancyNormalizedV1 = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Senior Engineer',
  company: 'Acme',
  location: null,
  requirements: [],
  responsibilities: [],
  benefits: [],
  seniority: null,
  employmentType: null,
  remotePolicy: null,
};

function makeResume(overrides: Partial<ResumeDto> = {}): ResumeDto {
  return {
    id: 'res1',
    originalName: 'cv.pdf',
    contentType: 'application/pdf',
    sizeBytes: 2048,
    contentHash: null,
    status: 'PARSED',
    parsedContent: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeVacancy(overrides: Partial<VacancyDto> = {}): VacancyDto {
  return {
    id: 'v1',
    title: 'Senior Engineer',
    company: 'Acme',
    location: null,
    url: null,
    sourceType: 'PASTE',
    requirementsCount: 2,
    normalized,
    userState: 'SAVED',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const analysis: MatchAnalysisV1 = {
  schemaVersion: 1,
  requirements: [
    {
      requirementId: 'r1',
      requirementText: 'TypeScript',
      type: 'SKILL',
      mustHave: true,
      weight: 0.8,
      coverage: 1,
      evidenceFactIds: ['f1'],
      matchedKeywords: ['typescript'],
    },
    {
      requirementId: 'r2',
      requirementText: 'Kubernetes',
      type: 'SKILL',
      mustHave: true,
      weight: 0.8,
      coverage: 0,
      evidenceFactIds: [],
      matchedKeywords: [],
    },
  ],
  covered: [{ requirementId: 'r1', evidenceFactIds: ['f1'], strength: 1 }],
  missing: [{ requirementId: 'r2', text: 'Kubernetes' }],
  subScores: { skill: 0.5 },
  recommendations: [
    {
      id: 'rec-1',
      type: 'ADD_EVIDENCE',
      priority: 'HIGH',
      claimPolicy: 'NEEDS_USER_EVIDENCE',
      requirementId: 'r2',
      text: 'Add evidence for Kubernetes',
      reason: 'must-have missing',
      missingKeywords: ['kubernetes'],
      matchedKeywords: [],
    },
    {
      id: 'rec-2',
      type: 'BUILD_PORTFOLIO_PROJECT',
      priority: 'MEDIUM',
      claimPolicy: 'LEARNING_ONLY',
      requirementId: 'r2',
      text: 'Build a project',
      reason: 'coaching only',
      missingKeywords: [],
      matchedKeywords: [],
    },
  ],
};

function makeMatch(overrides: Partial<MatchResultDto> = {}): MatchResultDto {
  return {
    id: 'm1',
    vacancyId: 'v1',
    resumeId: 'res1',
    score: 55,
    scoringVersion: 'scoring@v1',
    embeddingModel: 'none',
    isDegraded: false,
    degradedReason: null,
    analysis,
    createdAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

function renderPage(api: ApiClient, props: { pollIntervalMs?: number } = {}) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <MatchesPage {...props} />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function renderApp(api: ApiClient, path: string, authed: boolean) {
  const store = createMemoryTokenStore();
  if (authed) store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider api={api} tokenStore={store}>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

function readyApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return makeFakeApi({
    listResumes: vi.fn().mockResolvedValue([makeResume()]),
    listVacancies: vi.fn().mockResolvedValue([makeVacancy()]),
    listMatches: vi.fn().mockResolvedValue([]),
    ...overrides,
  });
}

async function renderAnalyzed(api?: ApiClient) {
  const client = api ?? readyApi({ analyzeMatch: vi.fn().mockResolvedValue(makeMatch()) });
  renderPage(client);
  fireEvent.click(await screen.findByRole('button', { name: 'Analyze match' }));
  await screen.findByTestId('match-result');
  return client;
}

afterEach(() => vi.restoreAllMocks());

describe('MatchesPage', () => {
  it('redirects unauthenticated users away from /app/matches', async () => {
    renderApp(makeFakeApi(), '/app/matches', false);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Matches nav link active on /app/matches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    renderApp(makeFakeApi(), '/app/matches', true);
    const link = await screen.findByRole('link', { name: 'Matches' });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('loads resumes and vacancies into selectable dropdowns', async () => {
    renderPage(readyApi());
    expect(await screen.findByRole('option', { name: 'cv.pdf' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Senior Engineer/ })).toBeInTheDocument();
  });

  it('shows the empty state when no parsed resume exists', async () => {
    renderPage(
      readyApi({ listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'UPLOADED' })]) }),
    );
    expect(await screen.findByText('Upload and parse a resume first.')).toBeInTheDocument();
  });

  it('shows the empty state when no normalized vacancy exists', async () => {
    renderPage(
      readyApi({ listVacancies: vi.fn().mockResolvedValue([makeVacancy({ normalized: null })]) }),
    );
    expect(
      await screen.findByText('Import a vacancy and extract requirements first.'),
    ).toBeInTheDocument();
  });

  it('analyzes a match and renders score, version and embedding model', async () => {
    const api = readyApi({ analyzeMatch: vi.fn().mockResolvedValue(makeMatch()) });
    await renderAnalyzed(api);
    expect(api.analyzeMatch).toHaveBeenCalledWith({ resumeId: 'res1', vacancyId: 'v1' });
    expect(screen.getByTestId('match-score')).toHaveTextContent('55');
    expect(screen.getByTestId('score-label')).toHaveTextContent('Partial match');
    expect(screen.getByText('scoring@v1')).toBeInTheDocument();
    expect(screen.getByText('none')).toBeInTheDocument();
  });

  it('disables the Analyze button while analysis is running', async () => {
    const api = readyApi({
      analyzeMatch: vi.fn().mockResolvedValue({
        jobId: 'j1',
        jobType: 'ANALYZE_MATCH',
        status: 'QUEUED',
        resource: { type: 'Vacancy', id: 'v1' },
      }),
      getJob: vi.fn().mockResolvedValue({ id: 'j1', status: 'ACTIVE', result: null }),
    });
    renderPage(api, { pollIntervalMs: 10000 });
    fireEvent.click(await screen.findByRole('button', { name: 'Analyze match' }));
    expect(await screen.findByRole('button', { name: 'Analyzing…' })).toBeDisabled();
  });

  it('polls the job and stops when it completes', async () => {
    const api = readyApi({
      analyzeMatch: vi.fn().mockResolvedValue({
        jobId: 'j1',
        jobType: 'ANALYZE_MATCH',
        status: 'QUEUED',
        resource: { type: 'Vacancy', id: 'v1' },
      }),
      getJob: vi
        .fn()
        .mockResolvedValue({ id: 'j1', status: 'COMPLETED', result: { refId: 'm1', score: 55 } }),
      getMatch: vi.fn().mockResolvedValue(makeMatch()),
    });
    renderPage(api, { pollIntervalMs: 5 });
    fireEvent.click(await screen.findByRole('button', { name: 'Analyze match' }));
    await screen.findByTestId('match-result');
    await waitFor(() => expect(api.getJob).toHaveBeenCalledTimes(1));
    expect(api.getMatch).toHaveBeenCalledWith('m1');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });

  it('shows an ApiError when analysis fails', async () => {
    const api = readyApi({
      analyzeMatch: vi
        .fn()
        .mockRejectedValue(new ApiClientError(422, 'RESUME_NOT_PARSED', 'parse first')),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Analyze match' }));
    expect(await screen.findByText('parse first')).toBeInTheDocument();
  });

  it('renders requirement coverage and highlights a missing must-have', async () => {
    await renderAnalyzed();
    const covered = within(screen.getByTestId('covered-list'));
    expect(covered.getByText('TypeScript')).toBeInTheDocument();
    const missing = screen.getByTestId('missing-list');
    expect(within(missing).getByText('Kubernetes')).toBeInTheDocument();
    expect(missing.querySelector('[data-must-have-missing="true"]')).not.toBeNull();
  });

  it('renders recommendations with claim-policy labels, HIGH first', async () => {
    await renderAnalyzed();
    const list = screen.getByTestId('recommendations-list');
    const items = within(list).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('High priority');
    expect(screen.getByTestId('claim-policy-rec-1')).toHaveTextContent('Needs your evidence');
    expect(screen.getByTestId('claim-policy-rec-2')).toHaveTextContent('Learning only');
  });

  it('renders previous matches from the list', async () => {
    renderPage(readyApi({ listMatches: vi.fn().mockResolvedValue([makeMatch()]) }));
    const table = await screen.findByRole('table');
    expect(within(table).getByText('55')).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: 'View' })).toBeInTheDocument();
  });

  it('archives a match after confirming in the dialog and drops it from previous matches', async () => {
    const listMatches = vi.fn().mockResolvedValueOnce([makeMatch()]).mockResolvedValue([]);
    const api = readyApi({ listMatches });
    renderPage(api);
    const table = await screen.findByRole('table');
    fireEvent.click(within(table).getByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(api.archiveMatch).toHaveBeenCalledWith('m1'));
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());
  });
});
