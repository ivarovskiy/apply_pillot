import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type {
  DocumentDto,
  DocumentVersionDto,
  MatchResultDto,
  ResumeDto,
  UserClaimDto,
  VacancyDto,
  VacancyNormalizedV1,
} from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { DocumentsPage } from './DocumentsPage';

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

const resume: ResumeDto = {
  id: 'res1',
  originalName: 'cv.pdf',
  contentType: 'application/pdf',
  sizeBytes: 2048,
  contentHash: null,
  status: 'PARSED',
  parsedContent: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const vacancy: VacancyDto = {
  id: 'v1',
  title: 'Senior Engineer',
  company: 'Acme',
  location: null,
  url: null,
  sourceType: 'PASTE',
  requirementsCount: 1,
  normalized,
  userState: 'SAVED',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const match: MatchResultDto = {
  id: 'm1',
  vacancyId: 'v1',
  resumeId: 'res1',
  score: 60,
  scoringVersion: 'scoring@v1',
  embeddingModel: 'none',
  isDegraded: false,
  degradedReason: null,
  analysis: {
    schemaVersion: 1,
    requirements: [],
    covered: [],
    missing: [],
    subScores: {},
    recommendations: [],
  },
  createdAt: '2026-01-02T00:00:00.000Z',
};

const claim: UserClaimDto = {
  id: 'uc1',
  text: 'Docker hobby projects',
  provenance: 'USER_PROVIDED_UNVERIFIED',
  source: 'USER_INPUT',
  evidenceFactIds: [],
  requirementId: null,
  vacancyId: null,
  matchResultId: null,
  createdAt: '2026-01-02T00:00:00.000Z',
};

function resumeContent() {
  return {
    schemaVersion: 1,
    type: 'RESUME',
    generationMode: 'AGGRESSIVE_GROUNDED',
    submittable: true,
    sections: [
      {
        id: 'experience',
        title: 'Experience',
        items: [{ id: 'i1', text: 'Worked on backend services', claimIds: ['c1'] }],
      },
    ],
    claims: [
      {
        id: 'c1',
        text: 'Backend engineering experience',
        provenance: 'VERIFIED',
        source: 'RESUME_EXTRACTION',
        claimPolicy: 'CAN_USE_IN_APPLICATION',
        evidenceFactIds: ['f1'],
        userClaimId: null,
        requirementId: null,
      },
    ],
  };
}
function coverContent() {
  return {
    schemaVersion: 1,
    type: 'COVER_LETTER',
    generationMode: 'AGGRESSIVE_GROUNDED',
    submittable: true,
    recipient: { company: 'Acme', role: 'Engineer' },
    paragraphs: [
      { id: 'opening', text: 'I am writing to express my interest.', claimIds: [] },
      { id: 'fit', text: 'My background is a strong fit.', claimIds: ['c1'] },
    ],
    claims: [
      {
        id: 'c1',
        text: 'Strong backend fit',
        provenance: 'VERIFIED',
        source: 'RESUME_EXTRACTION',
        claimPolicy: 'CAN_USE_IN_APPLICATION',
        evidenceFactIds: ['f1'],
        userClaimId: null,
        requirementId: null,
      },
    ],
  };
}

function makeVersion(overrides: Partial<DocumentVersionDto> = {}): DocumentVersionDto {
  return {
    id: 'ver1',
    seriesId: 'doc1',
    type: 'RESUME',
    version: 1,
    status: 'DRAFT',
    verificationStatus: 'VERIFIED',
    content: resumeContent(),
    sourceSnapshot: {},
    contentHash: 'sha256:c',
    snapshotHash: 'sha256:s',
    unverifiedClaimCount: 0,
    unverifiedClaims: null,
    templateKey: 'resume-default',
    templateVersion: 'resume@v1',
    renderParams: null,
    fileKey: null,
    createdAt: '2026-01-02T00:00:00.000Z',
    ...overrides,
  };
}

const document: DocumentDto = {
  id: 'doc1',
  type: 'RESUME',
  vacancyId: 'v1',
  matchResultId: 'm1',
  generationMode: 'AGGRESSIVE_GROUNDED',
  currentVersionId: 'ver1',
  approvedVersionId: null,
  versions: [
    {
      id: 'ver1',
      version: 1,
      status: 'DRAFT',
      verificationStatus: 'VERIFIED',
      unverifiedClaimCount: 0,
      createdAt: '2026-01-02T00:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T00:00:00.000Z',
};

function readyApi(overrides: Partial<ApiClient> = {}): ApiClient {
  return makeFakeApi({
    listResumes: vi.fn().mockResolvedValue([resume]),
    listVacancies: vi.fn().mockResolvedValue([vacancy]),
    listMatches: vi.fn().mockResolvedValue([match]),
    listDocuments: vi.fn().mockResolvedValue([document]),
    listUserClaims: vi.fn().mockResolvedValue([]),
    ...overrides,
  });
}

function renderPage(api: ApiClient) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <AuthProvider api={api} tokenStore={store}>
        <DocumentsPage />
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

/** Generate a document and wait for the version panel. */
async function renderGenerated(version: DocumentVersionDto, overrides: Partial<ApiClient> = {}) {
  const api = readyApi({
    generateResumeDocument: vi.fn().mockResolvedValue(version),
    generateCoverLetterDocument: vi.fn().mockResolvedValue(version),
    getDocumentVersion: vi.fn().mockResolvedValue(version),
    ...overrides,
  });
  renderPage(api);
  fireEvent.click(await screen.findByRole('button', { name: 'Generate document' }));
  await screen.findByTestId('version-panel');
  return api;
}

afterEach(() => vi.restoreAllMocks());

describe('DocumentsPage', () => {
  it('redirects unauthenticated users away from /app/documents', async () => {
    renderApp(makeFakeApi(), '/app/documents', false);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Documents nav link active on /app/documents', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]', { status: 200 })));
    renderApp(makeFakeApi(), '/app/documents', true);
    expect(await screen.findByRole('link', { name: 'Documents' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('loads inputs, documents and user claims', async () => {
    renderPage(readyApi({ listUserClaims: vi.fn().mockResolvedValue([claim]) }));
    expect(await screen.findByRole('option', { name: 'cv.pdf' })).toBeInTheDocument();
    expect(screen.getByText('Resume · Grounded (verified + your facts)')).toBeInTheDocument();
    expect(screen.getByText(/Docker hobby projects/)).toBeInTheDocument();
  });

  it('shows the empty state when no documents exist', async () => {
    renderPage(readyApi({ listDocuments: vi.fn().mockResolvedValue([]) }));
    expect(await screen.findByText('No documents generated yet.')).toBeInTheDocument();
  });

  it('blocks generation when no match exists', async () => {
    renderPage(readyApi({ listMatches: vi.fn().mockResolvedValue([]) }));
    expect(await screen.findByText('Run match analysis first.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate document' })).toBeDisabled();
  });

  it('generates a RESUME document and refreshes the list', async () => {
    const api = await renderGenerated(makeVersion());
    expect(api.generateResumeDocument).toHaveBeenCalledWith({
      vacancyId: 'v1',
      resumeId: 'res1',
      matchResultId: 'm1',
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    await waitFor(() => expect(api.listDocuments).toHaveBeenCalledTimes(2));
  });

  it('generates a COVER_LETTER document with the chosen mode', async () => {
    const api = readyApi({
      generateCoverLetterDocument: vi
        .fn()
        .mockResolvedValue(makeVersion({ type: 'COVER_LETTER', content: coverContent() })),
    });
    renderPage(api);
    await screen.findByRole('button', { name: 'Generate document' });
    fireEvent.change(screen.getByLabelText('Document type'), { target: { value: 'COVER_LETTER' } });
    fireEvent.change(screen.getByLabelText('Generation mode'), {
      target: { value: 'STRICT_VERIFIED' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate document' }));
    await waitFor(() =>
      expect(api.generateCoverLetterDocument).toHaveBeenCalledWith(
        expect.objectContaining({ generationMode: 'STRICT_VERIFIED' }),
      ),
    );
  });

  it('creates a user claim and shows the unverified label', async () => {
    const api = readyApi({
      createUserClaim: vi.fn().mockResolvedValue(claim),
      listUserClaims: vi.fn().mockResolvedValueOnce([]).mockResolvedValue([claim]),
    });
    renderPage(api);
    fireEvent.change(await screen.findByLabelText('Claim text'), {
      target: { value: 'Docker hobby projects' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add claim' }));
    await waitFor(() => expect(api.createUserClaim).toHaveBeenCalled());
    expect(
      await screen.findByText('User-provided, unverified — requires review/evidence.'),
    ).toBeInTheDocument();
  });

  it('includes selected user claim ids in generation', async () => {
    const api = readyApi({
      listUserClaims: vi.fn().mockResolvedValue([claim]),
      generateResumeDocument: vi.fn().mockResolvedValue(makeVersion()),
      getDocumentVersion: vi.fn().mockResolvedValue(makeVersion()),
    });
    renderPage(api);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Generate document' }));
    await waitFor(() =>
      expect(api.generateResumeDocument).toHaveBeenCalledWith(
        expect.objectContaining({ userClaimIds: ['uc1'] }),
      ),
    );
  });

  it('deletes a user claim', async () => {
    const api = readyApi({ listUserClaims: vi.fn().mockResolvedValue([claim]) });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.deleteUserClaim).toHaveBeenCalledWith('uc1'));
  });

  it('renders the document list with type and version status', async () => {
    renderPage(readyApi());
    expect(
      await screen.findByText('Resume · Grounded (verified + your facts)'),
    ).toBeInTheDocument();
    expect(screen.getByText(/v1 — Draft \/ Verified/)).toBeInTheDocument();
  });

  it('archives a document after confirming in the dialog and removes it from the active list', async () => {
    const listDocuments = vi.fn().mockResolvedValueOnce([document]).mockResolvedValue([]);
    const api = readyApi({ listDocuments });
    renderPage(api);
    fireEvent.click(await screen.findByRole('button', { name: 'Archive' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Confirm archive' }));
    await waitFor(() => expect(api.archiveDocument).toHaveBeenCalledWith('doc1'));
    await waitFor(() =>
      expect(
        screen.queryByText('Resume · Grounded (verified + your facts)'),
      ).not.toBeInTheDocument(),
    );
  });

  it('previews a resume version with sections, items and claim labels', async () => {
    await renderGenerated(makeVersion());
    const preview = within(await screen.findByTestId('resume-preview'));
    expect(preview.getByText('Experience')).toBeInTheDocument();
    expect(preview.getByText('Worked on backend services')).toBeInTheDocument();
    expect(screen.getByTestId('provenance-c1')).toHaveTextContent('Verified');
    expect(screen.getByTestId('policy-c1')).toHaveTextContent('Ready to use');
  });

  it('previews a cover letter version with paragraphs', async () => {
    await renderGenerated(makeVersion({ type: 'COVER_LETTER', content: coverContent() }));
    const preview = within(await screen.findByTestId('cover-letter-preview'));
    expect(preview.getByText('My background is a strong fit.')).toBeInTheDocument();
  });

  it('approves a version', async () => {
    const api = await renderGenerated(makeVersion(), {
      approveDocumentVersion: vi.fn().mockResolvedValue(makeVersion({ status: 'APPROVED' })),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.approveDocumentVersion).toHaveBeenCalledWith('ver1'));
    expect(await screen.findByText('Version approved.')).toBeInTheDocument();
  });

  it('shows DOCUMENT_NOT_VERIFIED when approval is rejected', async () => {
    await renderGenerated(makeVersion(), {
      approveDocumentVersion: vi
        .fn()
        .mockRejectedValue(new ApiClientError(422, 'DOCUMENT_NOT_VERIFIED', 'nope')),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(
      await screen.findByText('This version is not verified and cannot be approved.'),
    ).toBeInTheDocument();
  });

  it('renders a version to the chosen format', async () => {
    const api = await renderGenerated(makeVersion(), {
      renderDocumentVersion: vi.fn().mockResolvedValue({
        versionId: 'ver1',
        format: 'DOCX',
        fileKey: 'k',
        downloadUrl: 'u',
        expiresAt: 'e',
        reviewRequired: false,
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Render' }));
    await waitFor(() =>
      expect(api.renderDocumentVersion).toHaveBeenCalledWith('ver1', { format: 'DOCX' }),
    );
    expect(await screen.findByText('Rendered as DOCX.')).toBeInTheDocument();
  });

  it('downloads a rendered version via a presigned URL', async () => {
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null);
    const api = await renderGenerated(makeVersion({ fileKey: 'documents/x/y/DOCX/resume.docx' }), {
      downloadDocumentVersion: vi.fn().mockResolvedValue({
        versionId: 'ver1',
        format: 'DOCX',
        fileKey: 'k',
        downloadUrl: 'https://minio/u',
        expiresAt: 'e',
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(api.downloadDocumentVersion).toHaveBeenCalledWith('ver1'));
    expect(openSpy).toHaveBeenCalledWith('https://minio/u', '_blank', 'noopener,noreferrer');
  });

  it('shows DOCUMENT_NOT_RENDERED when downloading an unrendered version', async () => {
    await renderGenerated(makeVersion({ fileKey: 'k' }), {
      downloadDocumentVersion: vi
        .fn()
        .mockRejectedValue(new ApiClientError(409, 'DOCUMENT_NOT_RENDERED', 'render first')),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    expect(await screen.findByText('Render this document before downloading.')).toBeInTheDocument();
  });

  it('shows a review warning and approve warning for a non-submittable version', async () => {
    const unverified = makeVersion({
      status: 'NEEDS_REVIEW',
      verificationStatus: 'FAILED',
      unverifiedClaimCount: 1,
      content: { ...resumeContent(), submittable: false },
    });
    await renderGenerated(unverified);
    expect(screen.getByTestId('review-warning')).toBeInTheDocument();
    expect(screen.getByTestId('approve-warning')).toBeInTheDocument();
  });

  it('does not offer any UI to convert recommendations into claims', async () => {
    renderPage(readyApi());
    await screen.findByRole('button', { name: 'Generate document' });
    expect(screen.queryByRole('button', { name: /recommendation/i })).not.toBeInTheDocument();
  });
});
