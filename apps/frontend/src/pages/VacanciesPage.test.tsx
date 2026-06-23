import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { VacancyDto, VacancyNormalizedV1 } from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { VacanciesPage } from './VacanciesPage';

const normalized: VacancyNormalizedV1 = {
  schemaVersion: 1,
  source: 'stub',
  title: 'Senior Engineer',
  company: 'Acme',
  location: 'Remote',
  requirements: [
    {
      id: 'r1',
      type: 'SKILL',
      text: 'TypeScript',
      mustHave: true,
      weight: 0.8,
      keywords: ['typescript'],
    },
    { id: 'r2', type: 'SKILL', text: 'Go', mustHave: false, weight: 0.5, keywords: ['go'] },
    { id: 'r3', type: 'EXPERIENCE', text: '5 years', mustHave: true, weight: 0.8, keywords: [] },
  ],
  responsibilities: ['Build APIs', 'Mentor'],
  benefits: ['Equity'],
  seniority: 'senior',
  employmentType: 'full-time',
  remotePolicy: 'remote',
};

function makeVacancy(overrides: Partial<VacancyDto> = {}): VacancyDto {
  return {
    id: 'v1',
    title: 'Senior Engineer',
    company: 'Acme',
    location: 'Remote',
    url: null,
    sourceType: 'PASTE',
    requirementsCount: 0,
    normalized: null,
    userState: 'SAVED',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderPage(api: ApiClient, props: { pollIntervalMs?: number } = {}) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <VacanciesPage {...props} />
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

const PASTE_TEXT = 'Senior Backend Engineer role working with TypeScript and PostgreSQL.';

afterEach(() => vi.restoreAllMocks());

describe('VacanciesPage', () => {
  it('redirects unauthenticated users away from /app/vacancies', async () => {
    renderApp(makeFakeApi(), '/app/vacancies', false);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Vacancies nav link active on /app/vacancies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    renderApp(makeFakeApi(), '/app/vacancies', true);
    const link = await screen.findByRole('link', { name: 'Vacancies' });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('loads and lists vacancies', async () => {
    renderPage(makeFakeApi({ listVacancies: vi.fn().mockResolvedValue([makeVacancy()]) }));
    expect(await screen.findByRole('heading', { name: 'Senior Engineer' })).toBeInTheDocument();
  });

  it('shows the empty state when there are no vacancies', async () => {
    renderPage(makeFakeApi({ listVacancies: vi.fn().mockResolvedValue([]) }));
    expect(await screen.findByText('No vacancies imported yet.')).toBeInTheDocument();
  });

  it('validates that pasted text is present and long enough', async () => {
    const api = makeFakeApi();
    renderPage(api);
    await screen.findByText('No vacancies imported yet.');
    fireEvent.change(screen.getByLabelText('Vacancy text'), { target: { value: 'too short' } });
    fireEvent.click(screen.getByRole('button', { name: 'Import vacancy' }));
    expect(await screen.findByText(/at least 20/)).toBeInTheDocument();
    expect(api.importVacancy).not.toHaveBeenCalled();
  });

  it('imports a pasted vacancy and refreshes the list', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([]),
      importVacancy: vi.fn().mockResolvedValue(makeVacancy()),
    });
    renderPage(api);
    await screen.findByText('No vacancies imported yet.');
    fireEvent.change(screen.getByLabelText('Vacancy text'), { target: { value: PASTE_TEXT } });
    fireEvent.click(screen.getByRole('button', { name: 'Import vacancy' }));

    await waitFor(() =>
      expect(api.importVacancy).toHaveBeenCalledWith({ sourceType: 'PASTE', raw: PASTE_TEXT }),
    );
    await waitFor(() => expect(api.listVacancies).toHaveBeenCalledTimes(2));
  });

  it('imports a URL (metadata-only) vacancy', async () => {
    const api = makeFakeApi({
      importVacancy: vi
        .fn()
        .mockResolvedValue(makeVacancy({ sourceType: 'URL', url: 'https://x.test/job' })),
    });
    renderPage(api);
    await screen.findByText('No vacancies imported yet.');
    fireEvent.click(screen.getByRole('button', { name: /Add URL \(metadata only\)/ }));
    fireEvent.change(screen.getByLabelText('Vacancy URL'), {
      target: { value: 'https://x.test/job/1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Import vacancy' }));
    await waitFor(() =>
      expect(api.importVacancy).toHaveBeenCalledWith({
        sourceType: 'URL',
        url: 'https://x.test/job/1',
      }),
    );
  });

  it('shows an ApiError when import fails', async () => {
    const api = makeFakeApi({
      importVacancy: vi.fn().mockRejectedValue(new ApiClientError(400, 'BAD', 'invalid paste')),
    });
    renderPage(api);
    await screen.findByText('No vacancies imported yet.');
    fireEvent.change(screen.getByLabelText('Vacancy text'), { target: { value: PASTE_TEXT } });
    fireEvent.click(screen.getByRole('button', { name: 'Import vacancy' }));
    expect(await screen.findByText('invalid paste')).toBeInTheDocument();
  });

  it('extracts requirements via POST', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([makeVacancy()]),
      extractVacancyRequirements: vi
        .fn()
        .mockResolvedValue(makeVacancy({ normalized, requirementsCount: 3 })),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Extract requirements' }));
    await waitFor(() => expect(api.extractVacancyRequirements).toHaveBeenCalledWith('v1'));
  });

  it('disables the extract button while extraction is running', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([makeVacancy()]),
      extractVacancyRequirements: vi.fn().mockResolvedValue({
        jobId: 'j1',
        jobType: 'EXTRACT_REQUIREMENTS',
        status: 'QUEUED',
        resource: { type: 'Vacancy', id: 'v1' },
      }),
      getJob: vi.fn().mockResolvedValue({ id: 'j1', status: 'ACTIVE' }),
    });
    renderPage(api, { pollIntervalMs: 10000 });
    fireEvent.click(await screen.findByRole('button', { name: 'Extract requirements' }));
    expect(await screen.findByRole('button', { name: 'Extracting…' })).toBeDisabled();
  });

  it('polls the job and stops when it completes', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([makeVacancy()]),
      extractVacancyRequirements: vi.fn().mockResolvedValue({
        jobId: 'j1',
        jobType: 'EXTRACT_REQUIREMENTS',
        status: 'QUEUED',
        resource: { type: 'Vacancy', id: 'v1' },
      }),
      getJob: vi.fn().mockResolvedValue({ id: 'j1', status: 'COMPLETED' }),
    });
    renderPage(api, { pollIntervalMs: 5 });
    fireEvent.click(await screen.findByRole('button', { name: 'Extract requirements' }));
    await waitFor(() => expect(api.getJob).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });

  it('shows a friendly message for VACANCY_DESCRIPTION_EMPTY', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([makeVacancy({ sourceType: 'URL' })]),
      extractVacancyRequirements: vi
        .fn()
        .mockRejectedValue(new ApiClientError(422, 'VACANCY_DESCRIPTION_EMPTY', 'empty')),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Extract requirements' }));
    expect(
      await screen.findByText(/URL import currently stores metadata only/),
    ).toBeInTheDocument();
  });

  it('shows an ApiError when extraction fails', async () => {
    const api = makeFakeApi({
      listVacancies: vi.fn().mockResolvedValue([makeVacancy()]),
      extractVacancyRequirements: vi
        .fn()
        .mockRejectedValue(new ApiClientError(500, 'BOOM', 'extraction broke')),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Extract requirements' }));
    expect(await screen.findByText('extraction broke')).toBeInTheDocument();
  });

  it('renders the normalized requirements summary with counts and groups', async () => {
    renderPage(
      makeFakeApi({
        listVacancies: vi
          .fn()
          .mockResolvedValue([makeVacancy({ normalized, requirementsCount: 3 })]),
      }),
    );
    const summary = within(await screen.findByTestId('requirements-summary'));
    expect(summary.getByText('Total requirements: 3')).toBeInTheDocument();
    expect(summary.getByText('Must-have: 2')).toBeInTheDocument();
    expect(summary.getByText('Optional: 1')).toBeInTheDocument();
    expect(summary.getByText('Skill: 2')).toBeInTheDocument();
    expect(summary.getByText('Experience: 1')).toBeInTheDocument();
    // already extracted → no extract button
    expect(screen.queryByRole('button', { name: 'Extract requirements' })).not.toBeInTheDocument();
  });

  it('groups must-have and optional requirement texts', async () => {
    renderPage(
      makeFakeApi({
        listVacancies: vi
          .fn()
          .mockResolvedValue([makeVacancy({ normalized, requirementsCount: 3 })]),
      }),
    );
    const mustHave = within(await screen.findByTestId('must-have-group'));
    expect(mustHave.getByText('TypeScript')).toBeInTheDocument();
    expect(mustHave.getByText('5 years')).toBeInTheDocument();
    const optional = within(screen.getByTestId('optional-group'));
    expect(optional.getByText('Go')).toBeInTheDocument();
  });

  it('archives a vacancy after confirming in the dialog', async () => {
    const listVacancies = vi.fn().mockResolvedValueOnce([makeVacancy()]).mockResolvedValue([]);
    const api = makeFakeApi({ listVacancies });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(api.archiveVacancy).toHaveBeenCalledWith('v1'));
  });
});
