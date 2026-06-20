import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { ApiClientError } from './errors';
import { createMemoryTokenStore } from './token-store';

const json = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const tokens = {
  accessToken: 'access-1',
  accessExpiresAt: 'x',
  refreshToken: 'refresh-1',
  refreshExpiresAt: 'y',
};

afterEach(() => vi.restoreAllMocks());

describe('api client auth', () => {
  it('attaches Authorization: Bearer for authenticated requests', async () => {
    const store = createMemoryTokenStore();
    store.setSession(tokens);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ id: 'u1', email: 'a@b.c', createdAt: 'z' }, 200));
    vi.stubGlobal('fetch', fetchMock);

    const api = createApiClient('http://api.test/api/v1', store);
    await api.me();

    const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('parses the ApiError envelope on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(
            { error: { code: 'INVALID_CREDENTIALS', message: 'bad', status: 401, traceId: 't' } },
            401,
          ),
        ),
    );
    const api = createApiClient('http://api.test/api/v1');
    const error = await api.login({ email: 'a@b.c', password: 'x' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
  });

  it('refreshes once on a 401 then retries the original request', async () => {
    const store = createMemoryTokenStore();
    store.setSession(tokens);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({ error: { code: 'UNAUTHORIZED', message: 'no', status: 401 } }, 401),
      )
      .mockResolvedValueOnce(
        json(
          {
            accessToken: 'access-2',
            accessExpiresAt: 'x',
            refreshToken: 'refresh-2',
            refreshExpiresAt: 'y',
          },
          200,
        ),
      )
      .mockResolvedValueOnce(json({ id: 'u1', email: 'a@b.c', createdAt: 'z' }, 200));
    vi.stubGlobal('fetch', fetchMock);

    const api = createApiClient('http://api.test/api/v1', store);
    const me = await api.me();

    expect(me.email).toBe('a@b.c');
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://api.test/api/v1/auth/refresh');
    expect(store.getAccessToken()).toBe('access-2');
  });
});
