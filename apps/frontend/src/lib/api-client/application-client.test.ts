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

describe('api client application methods', () => {
  it('createApplication posts with the Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 'a1', currentStatus: 'READY' }, 201));
    vi.stubGlobal('fetch', fetchMock);
    await authedClient().createApplication({ vacancyId: 'v1', resumeVersionId: 'ver1' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/applications');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('listApplications parses the response array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'a1' }, { id: 'a2' }], 200)));
    expect(await authedClient().listApplications()).toHaveLength(2);
  });

  it('getApplication parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(json({ id: 'a1', currentStatus: 'DRAFT' }, 200)),
    );
    expect(await authedClient().getApplication('a1')).toMatchObject({ id: 'a1' });
  });

  it('updateApplicationStatus PATCHes and parses the response', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ id: 'a1', currentStatus: 'SUBMITTED' }, 200));
    vi.stubGlobal('fetch', fetchMock);
    await authedClient().updateApplicationStatus('a1', { status: 'SUBMITTED' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/applications/a1/status');
    expect(init?.method).toBe('PATCH');
  });

  it('listApplicationEvents parses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'e1', type: 'CREATED' }], 200)));
    expect(await authedClient().listApplicationEvents('a1')).toHaveLength(1);
  });

  it('parses the ApiError envelope (INVALID_STATE_TRANSITION)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ error: { code: 'INVALID_STATE_TRANSITION', message: 'no', status: 409 } }, 409),
        ),
    );
    const error = await authedClient()
      .updateApplicationStatus('a1', { status: 'SUBMITTED' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 409, code: 'INVALID_STATE_TRANSITION' });
  });
});
