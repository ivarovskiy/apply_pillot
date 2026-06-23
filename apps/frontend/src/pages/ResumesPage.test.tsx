import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ParsedResumeContent, ResumeDto } from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { ResumesPage } from './ResumesPage';

function makeResume(overrides: Partial<ResumeDto> = {}): ResumeDto {
  return {
    id: 'r1',
    originalName: 'cv.pdf',
    contentType: 'application/pdf',
    sizeBytes: 2048,
    contentHash: null,
    status: 'UPLOADED',
    parsedContent: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const parsedContent: ParsedResumeContent = {
  schemaVersion: 1,
  source: 'stub',
  candidate: { name: 'Jane Doe', email: 'jane@test.local', phone: null, location: null, links: [] },
  summary: null,
  skills: [
    { name: 'TypeScript', category: null, level: null },
    { name: 'Go', category: null, level: null },
  ],
  experience: [{ company: 'Acme', title: 'Eng', startDate: null, endDate: null, bullets: [] }],
  education: [],
  certifications: [],
  facts: [],
};

const uploadTarget = {
  url: 'http://storage.test/bucket/key',
  method: 'PUT' as const,
  headers: { 'content-type': 'application/pdf' },
  expiresAt: '2026-01-01T00:15:00.000Z',
};

/** Render ResumesPage directly inside an authenticated provider (fast polling for tests). */
function renderPage(api: ApiClient, props: { pollIntervalMs?: number } = {}) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <ResumesPage {...props} />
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

afterEach(() => vi.restoreAllMocks());

describe('ResumesPage', () => {
  it('redirects unauthenticated users away from /app/resumes', async () => {
    renderApp(makeFakeApi(), '/app/resumes', false);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Resumes nav link active on /app/resumes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    renderApp(makeFakeApi(), '/app/resumes', true);
    const link = await screen.findByRole('link', { name: 'Resumes' });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('archives a resume after confirming in the dialog and refreshes the active list', async () => {
    const listResumes = vi.fn().mockResolvedValueOnce([makeResume()]).mockResolvedValue([]);
    const api = makeFakeApi({ listResumes });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(api.archiveResume).toHaveBeenCalledWith('r1'));
    await waitFor(() => expect(screen.queryByText('cv.pdf')).not.toBeInTheDocument());
  });

  it('does not archive a resume when the confirm dialog is cancelled', async () => {
    const api = makeFakeApi({ listResumes: vi.fn().mockResolvedValue([makeResume()]) });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(api.archiveResume).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('loads and lists resumes', async () => {
    renderPage(makeFakeApi({ listResumes: vi.fn().mockResolvedValue([makeResume()]) }));
    expect(await screen.findByText('cv.pdf')).toBeInTheDocument();
    expect(screen.getByTestId('status-r1')).toHaveTextContent('Uploaded');
  });

  it('shows the empty state when there are no resumes', async () => {
    renderPage(makeFakeApi({ listResumes: vi.fn().mockResolvedValue([]) }));
    expect(await screen.findByText('No resumes uploaded yet.')).toBeInTheDocument();
  });

  it('rejects an unsupported file type', async () => {
    const api = makeFakeApi();
    renderPage(api);
    await screen.findByText('No resumes uploaded yet.');
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText(/Resume file/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText(/Unsupported file type/)).toBeInTheDocument();
    expect(api.createResumeUpload).not.toHaveBeenCalled();
  });

  it('uploads via POST then PUTs to the presigned URL and refreshes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const api = makeFakeApi({
      listResumes: vi.fn().mockResolvedValue([]),
      createResumeUpload: vi
        .fn()
        .mockResolvedValue({ resumeId: 'r1', status: 'UPLOAD_PENDING', upload: uploadTarget }),
    });
    renderPage(api);
    await screen.findByText('No resumes uploaded yet.');

    const file = new File(['pdf'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Resume file/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByText('Uploaded cv.pdf.')).toBeInTheDocument();
    expect(api.createResumeUpload).toHaveBeenCalledWith({
      filename: 'cv.pdf',
      contentType: 'application/pdf',
      size: file.size,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://storage.test/bucket/key',
      expect.objectContaining({ method: 'PUT' }),
    );
    await waitFor(() => expect(api.listResumes).toHaveBeenCalledTimes(2));
  });

  it('shows an error when the presigned upload fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    const api = makeFakeApi({
      listResumes: vi.fn().mockResolvedValue([]),
      createResumeUpload: vi
        .fn()
        .mockResolvedValue({ resumeId: 'r1', status: 'UPLOAD_PENDING', upload: uploadTarget }),
    });
    renderPage(api);
    await screen.findByText('No resumes uploaded yet.');
    const file = new File(['pdf'], 'cv.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText(/Resume file/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText(/Storage upload failed \(500\)/)).toBeInTheDocument();
  });

  it('starts parsing via POST /resumes/:id/parse', async () => {
    const api = makeFakeApi({
      listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'UPLOADED' })]),
      parseResume: vi
        .fn()
        .mockResolvedValue({ resumeId: 'r1', status: 'PARSED', jobId: null, factsCount: 0 }),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Parse' }));
    await waitFor(() => expect(api.parseResume).toHaveBeenCalledWith('r1'));
  });

  it('disables the parse button while the resume is PARSING', async () => {
    renderPage(
      makeFakeApi({ listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'PARSING' })]) }),
    );
    expect(await screen.findByRole('button', { name: 'Parsing…' })).toBeDisabled();
  });

  it('polls the job and stops when it completes', async () => {
    const api = makeFakeApi({
      listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'UPLOADED' })]),
      parseResume: vi.fn().mockResolvedValue({
        jobId: 'j1',
        jobType: 'PARSE_RESUME',
        status: 'QUEUED',
        resource: { type: 'Resume', id: 'r1' },
      }),
      getJob: vi.fn().mockResolvedValue({ id: 'j1', status: 'COMPLETED' }),
    });
    renderPage(api, { pollIntervalMs: 5 });
    fireEvent.click(await screen.findByRole('button', { name: 'Parse' }));
    await waitFor(() => expect(api.getJob).toHaveBeenCalledTimes(1));
    expect(api.listResumes).toHaveBeenCalled(); // refreshed at least once after parse
    // polling stopped: no further job polls after completion
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(api.getJob).toHaveBeenCalledTimes(1);
  });

  it('shows an ApiError when parsing fails to start', async () => {
    const api = makeFakeApi({
      listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'UPLOADED' })]),
      parseResume: vi.fn().mockRejectedValue(new ApiClientError(422, 'EMPTY', 'cannot parse')),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Parse' }));
    expect(await screen.findByText('cannot parse')).toBeInTheDocument();
  });

  it('renders parsed counts when parsedContent exists', async () => {
    renderPage(
      makeFakeApi({
        listResumes: vi.fn().mockResolvedValue([makeResume({ status: 'PARSED', parsedContent })]),
      }),
    );
    const summary = within(await screen.findByTestId('parsed-summary'));
    expect(summary.getByText('Skills: 2')).toBeInTheDocument();
    expect(summary.getByText('Experience: 1')).toBeInTheDocument();
    expect(summary.getByText('Name: Jane Doe')).toBeInTheDocument();
  });
});
