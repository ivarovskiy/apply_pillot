import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { ApiClientError } from './errors';
import { createMemoryTokenStore } from './token-store';

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const tokens = {
  accessToken: 'access-1',
  accessExpiresAt: 'x',
  refreshToken: 'r',
  refreshExpiresAt: 'y',
};

afterEach(() => vi.restoreAllMocks());

function authedClient() {
  const store = createMemoryTokenStore();
  store.setSession(tokens);
  return createApiClient('http://api.test/api/v1', store);
}

describe('api client document + user-claim methods', () => {
  it('listDocuments attaches the Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json([], 200));
    vi.stubGlobal('fetch', fetchMock);
    await authedClient().listDocuments();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/documents');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('generateResumeDocument posts and parses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'ver1', type: 'RESUME' }, 201)));
    expect(
      await authedClient().generateResumeDocument({
        resumeId: 'r1',
        vacancyId: 'v1',
        matchResultId: 'm1',
        generationMode: 'AGGRESSIVE_GROUNDED',
      }),
    ).toMatchObject({ id: 'ver1' });
  });

  it('generateCoverLetterDocument posts to the cover-letter endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 'ver2', type: 'COVER_LETTER' }, 201));
    vi.stubGlobal('fetch', fetchMock);
    await authedClient().generateCoverLetterDocument({
      resumeId: 'r1',
      vacancyId: 'v1',
      matchResultId: 'm1',
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'http://api.test/api/v1/documents/generate/cover-letter',
    );
  });

  it('approveDocumentVersion parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ id: 'ver1', status: 'APPROVED' }, 200)),
    );
    expect(await authedClient().approveDocumentVersion('ver1')).toMatchObject({
      status: 'APPROVED',
    });
  });

  it('renderDocumentVersion parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ versionId: 'ver1', format: 'DOCX', downloadUrl: 'u', reviewRequired: false }, 201),
        ),
    );
    expect(await authedClient().renderDocumentVersion('ver1', { format: 'DOCX' })).toMatchObject({
      format: 'DOCX',
    });
  });

  it('downloadDocumentVersion parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ versionId: 'ver1', downloadUrl: 'u' }, 200)),
    );
    expect(await authedClient().downloadDocumentVersion('ver1')).toMatchObject({
      downloadUrl: 'u',
    });
  });

  it('listUserClaims and createUserClaim parse responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'c1' }], 200)));
    expect(await authedClient().listUserClaims()).toHaveLength(1);

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'c1', text: 'x' }, 201)));
    expect(
      await authedClient().createUserClaim({ text: 'x'.repeat(5), provenance: 'USER_PROVIDED' }),
    ).toMatchObject({ id: 'c1' });
  });

  it('deleteUserClaim handles a 204 (no body)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(authedClient().deleteUserClaim('c1')).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/user-claims/c1');
    expect(init?.method).toBe('DELETE');
  });

  it('parses the ApiError envelope (DOCUMENT_NOT_RENDERED)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(
            { error: { code: 'DOCUMENT_NOT_RENDERED', message: 'render first', status: 409 } },
            409,
          ),
        ),
    );
    const error = await authedClient()
      .downloadDocumentVersion('ver1')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 409, code: 'DOCUMENT_NOT_RENDERED' });
  });
});
