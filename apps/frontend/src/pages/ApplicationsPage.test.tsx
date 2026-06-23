import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type {
  ApplicationDetailDto,
  ApplicationDto,
  ApplicationEventDto,
  DocumentDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { ApplicationStatusActions } from '../features/applications/ApplicationStatusActions';
import { ApplicationsPage } from './ApplicationsPage';

const VAC = '11111111-1111-1111-1111-111111111111';
const RVER1 = '22222222-2222-2222-2222-222222222221';
const RVER2 = '22222222-2222-2222-2222-222222222222';
const CVER1 = '33333333-3333-3333-3333-333333333331';
const CVER2 = '33333333-3333-3333-3333-333333333332';

const vacancy: VacancyDto = {
  id: VAC,
  title: 'Senior Engineer',
  company: 'Acme',
  location: null,
  url: null,
  sourceType: 'PASTE',
  requirementsCount: 1,
  normalized: null,
  userState: 'SAVED',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const resumeDoc: DocumentDto = {
  id: 'doc1',
  type: 'RESUME',
  vacancyId: VAC,
  matchResultId: 'm1',
  generationMode: 'AGGRESSIVE_GROUNDED',
  currentVersionId: RVER1,
  approvedVersionId: RVER1,
  versions: [
    {
      id: RVER1,
      version: 1,
      status: 'APPROVED',
      verificationStatus: 'VERIFIED',
      unverifiedClaimCount: 0,
      createdAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: RVER2,
      version: 2,
      status: 'DRAFT',
      verificationStatus: 'VERIFIED',
      unverifiedClaimCount: 0,
      createdAt: '2026-01-03T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T00:00:00.000Z',
};
const coverDoc: DocumentDto = {
  id: 'doc2',
  type: 'COVER_LETTER',
  vacancyId: VAC,
  matchResultId: 'm1',
  generationMode: 'AGGRESSIVE_GROUNDED',
  currentVersionId: CVER1,
  approvedVersionId: CVER1,
  versions: [
    {
      id: CVER1,
      version: 1,
      status: 'APPROVED',
      verificationStatus: 'VERIFIED',
      unverifiedClaimCount: 0,
      createdAt: '2026-01-02T00:00:00.000Z',
    },
    {
      id: CVER2,
      version: 2,
      status: 'NEEDS_REVIEW',
      verificationStatus: 'FAILED',
      unverifiedClaimCount: 1,
      createdAt: '2026-01-03T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T00:00:00.000Z',
};

const application: ApplicationDto = {
  id: 'a1',
  vacancyId: VAC,
  resumeVersionId: RVER1,
  coverLetterVersionId: CVER1,
  currentStatus: 'READY',
  appliedAt: null,
  notes: 'Applied manually',
  createdAt: '2026-01-04T00:00:00.000Z',
};

const detail: ApplicationDetailDto = {
  ...application,
  vacancy: { id: VAC, title: 'Senior Engineer', company: 'Acme' },
  resumeVersion: {
    id: RVER1,
    type: 'RESUME',
    version: 1,
    status: 'APPROVED',
    verificationStatus: 'VERIFIED',
  },
  coverLetterVersion: {
    id: CVER1,
    type: 'COVER_LETTER',
    version: 1,
    status: 'APPROVED',
    verificationStatus: 'VERIFIED',
  },
  submissionSnapshot: null,
};

const submittedDetail: ApplicationDetailDto = {
  ...detail,
  currentStatus: 'SUBMITTED',
  appliedAt: '2026-01-05T00:00:00.000Z',
  submissionSnapshot: {
    submittedAt: '2026-01-05T00:00:00.000Z',
    resumeVersionId: RVER1,
    coverLetterVersionId: CVER1,
    resume: { contentHash: 'sha256:rc', snapshotHash: 'sha256:rs', fileKey: null },
    coverLetter: { contentHash: 'sha256:cc', snapshotHash: 'sha256:cs', fileKey: null },
  },
};

const events: ApplicationEventDto[] = [
  {
    id: 'e1',
    type: 'CREATED',
    fromStatus: null,
    toStatus: 'READY',
    note: null,
    metadata: null,
    occurredAt: '2026-01-04T00:00:00.000Z',
  },
  {
    id: 'e2',
    type: 'DOCUMENTS_LINKED',
    fromStatus: null,
    toStatus: null,
    note: null,
    metadata: null,
    occurredAt: '2026-01-04T00:01:00.000Z',
  },
  {
    id: 'e3',
    type: 'SUBMITTED',
    fromStatus: 'READY',
    toStatus: 'SUBMITTED',
    note: 'done',
    metadata: null,
    occurredAt: '2026-01-05T00:00:00.000Z',
  },
];

function readyApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return makeFakeApi({
    listVacancies: vi.fn().mockResolvedValue([vacancy]),
    listDocuments: vi.fn().mockResolvedValue([resumeDoc, coverDoc]),
    listApplications: vi.fn().mockResolvedValue([application]),
    getApplication: vi.fn().mockResolvedValue(detail),
    listApplicationEvents: vi.fn().mockResolvedValue(events),
    ...overrides,
  });
}

function renderPage(api: ApiClient) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <ApplicationsPage />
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

async function openDetail(api: ApiClient) {
  renderPage(api);
  fireEvent.click(await screen.findByRole('button', { name: 'View' }));
  await screen.findByTestId('application-detail');
}

afterEach(() => vi.restoreAllMocks());

describe('ApplicationsPage', () => {
  it('redirects unauthenticated users away from /app/applications', async () => {
    renderApp(makeFakeApi(), '/app/applications', false);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Applications nav link active on /app/applications', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    renderApp(makeFakeApi(), '/app/applications', true);
    expect(await screen.findByRole('link', { name: 'Applications' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('renders a single page h1 distinct from the list section heading', async () => {
    renderPage(readyApi());
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Applications' }),
    ).toBeInTheDocument();
    // The list section heading is distinct (no duplicate "Applications" heading).
    expect(screen.getByRole('heading', { name: 'Tracked applications' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: 'Applications' })).toHaveLength(1);
  });

  it('loads vacancies, documents and applications', async () => {
    renderPage(readyApi());
    expect(await screen.findByRole('option', { name: /Senior Engineer/ })).toBeInTheDocument();
    expect(screen.getByTestId('app-status-a1')).toHaveTextContent('Ready');
  });

  it('shows the empty state when no applications exist', async () => {
    renderPage(readyApi({ listApplications: vi.fn().mockResolvedValue([]) }));
    expect(await screen.findByText('No applications tracked yet.')).toBeInTheDocument();
  });

  it('blocks creation without an approved resume version', async () => {
    renderPage(readyApi({ listDocuments: vi.fn().mockResolvedValue([]) }));
    expect(
      await screen.findByText('Generate and approve a resume document first.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create application' })).toBeDisabled();
  });

  it('only shows approved RESUME and COVER_LETTER versions in the selects', async () => {
    renderPage(readyApi());
    await screen.findByLabelText('Approved resume version');
    expect(screen.getByRole('option', { name: 'Resume v1' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Resume v2' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Cover letter v1' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Cover letter v2' })).not.toBeInTheDocument();
  });

  it('creates an application and refreshes the list', async () => {
    const api = readyApi({ createApplication: vi.fn().mockResolvedValue(application) });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Create application' }));
    await waitFor(() =>
      expect(api.createApplication).toHaveBeenCalledWith(
        expect.objectContaining({ vacancyId: VAC, resumeVersionId: RVER1 }),
      ),
    );
    await waitFor(() => expect(api.listApplications).toHaveBeenCalledTimes(2));
  });

  it('opens detail and timeline when an application is selected', async () => {
    const api = readyApi();
    await openDetail(api);
    expect(api.getApplication).toHaveBeenCalledWith('a1');
    expect(api.listApplicationEvents).toHaveBeenCalledWith('a1');
    expect(screen.getByTestId('detail-status')).toHaveTextContent('Ready');
    expect(screen.getByTestId('event-type-e1')).toHaveTextContent('Created');
    expect(screen.getByTestId('event-type-e2')).toHaveTextContent('Documents linked');
    expect(screen.getByTestId('event-type-e3')).toHaveTextContent('Submitted');
  });

  it('renders the submission snapshot for a submitted application', async () => {
    await openDetail(readyApi({ getApplication: vi.fn().mockResolvedValue(submittedDetail) }));
    const snapshot = within(screen.getByTestId('submission-snapshot'));
    expect(snapshot.getByText(`Resume version: ${RVER1}`)).toBeInTheDocument();
    expect(snapshot.getByText('Resume content hash: sha256:rc')).toBeInTheDocument();
  });

  it('shows only allowed next transitions and the manual-tracker note', async () => {
    await openDetail(readyApi());
    expect(
      screen.getByText(/Submitting only records that you applied manually/),
    ).toBeInTheDocument();
    const nextStatus = within(screen.getByLabelText('Next status'));
    expect(nextStatus.getByRole('option', { name: 'Submitted' })).toBeInTheDocument();
    expect(nextStatus.queryByRole('option', { name: 'Interview' })).not.toBeInTheDocument();
  });

  it('updates status via PATCH', async () => {
    const api = readyApi({
      updateApplicationStatus: vi
        .fn()
        .mockResolvedValue({ ...application, currentStatus: 'SUBMITTED' }),
    });
    await openDetail(api);
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }));
    await waitFor(() =>
      expect(api.updateApplicationStatus).toHaveBeenCalledWith(
        'a1',
        expect.objectContaining({ status: 'SUBMITTED' }),
      ),
    );
  });

  it('re-defaults the status select when the application status changes (no stale invalid transition)', async () => {
    // Regression: the detail panel is reused (not remounted) across status changes,
    // so the select must re-default from the previous status to the new valid next
    // status — otherwise it would submit a same-state, invalid transition.
    const api = readyApi();
    const store = createMemoryTokenStore();
    store.setSession(FAKE_AUTH_RESPONSE.tokens);
    const draft = { ...application, currentStatus: 'DRAFT' as const };
    const ready = { ...application, currentStatus: 'READY' as const };

    const { rerender } = render(
      <AuthProvider api={api} tokenStore={store}>
        <ApplicationStatusActions application={draft} onChanged={() => {}} />
      </AuthProvider>,
    );
    expect(
      within(screen.getByLabelText('Next status')).getByRole('option', { name: 'Ready' }),
    ).toBeInTheDocument();

    rerender(
      <AuthProvider api={api} tokenStore={store}>
        <ApplicationStatusActions application={ready} onChanged={() => {}} />
      </AuthProvider>,
    );
    expect(
      within(screen.getByLabelText('Next status')).getByRole('option', { name: 'Submitted' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Update status' }));
    await waitFor(() =>
      expect(api.updateApplicationStatus).toHaveBeenCalledWith(
        application.id,
        expect.objectContaining({ status: 'SUBMITTED' }),
      ),
    );
  });

  it('shows INVALID_STATE_TRANSITION clearly', async () => {
    const api = readyApi({
      updateApplicationStatus: vi
        .fn()
        .mockRejectedValue(new ApiClientError(409, 'INVALID_STATE_TRANSITION', 'no')),
    });
    await openDetail(api);
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }));
    expect(await screen.findByText('That status transition is not allowed.')).toBeInTheDocument();
  });

  it('shows APPLICATION_DOCS_NOT_APPROVED clearly', async () => {
    const api = readyApi({
      updateApplicationStatus: vi
        .fn()
        .mockRejectedValue(new ApiClientError(422, 'APPLICATION_DOCS_NOT_APPROVED', 'no')),
    });
    await openDetail(api);
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }));
    expect(
      await screen.findByText('Linked documents must be approved before submitting.'),
    ).toBeInTheDocument();
  });

  it('archives an application after confirming in the dialog', async () => {
    const listApplications = vi.fn().mockResolvedValueOnce([application]).mockResolvedValue([]);
    const api = readyApi({ listApplications });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(api.archiveApplication).toHaveBeenCalledWith('a1'));
  });

  it('shows an ApiError when loading a non-owned application', async () => {
    const api = readyApi({
      getApplication: vi
        .fn()
        .mockRejectedValue(new ApiClientError(404, 'APPLICATION_NOT_FOUND', 'not found')),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));
    expect(await screen.findByText('not found')).toBeInTheDocument();
  });
});
