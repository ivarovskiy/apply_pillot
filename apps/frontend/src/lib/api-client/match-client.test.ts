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

describe('api client match methods', () => {
  it('analyzeMatch posts with the Authorization header', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ jobId: 'j1', jobType: 'ANALYZE_MATCH', status: 'QUEUED' }, 202));
    vi.stubGlobal('fetch', fetchMock);

    await authedClient().analyzeMatch({ resumeId: 'r1', vacancyId: 'v1' });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/matches/analyze');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('listMatches parses the response array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'm1' }, { id: 'm2' }], 200)));
    expect(await authedClient().listMatches()).toHaveLength(2);
  });

  it('getMatch parses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'm1', score: 42 }, 200)));
    expect(await authedClient().getMatch('m1')).toMatchObject({ id: 'm1', score: 42 });
  });

  it('getLatestMatchForVacancy parses the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 'm1', vacancyId: 'v1' }, 200));
    vi.stubGlobal('fetch', fetchMock);
    expect(await authedClient().getLatestMatchForVacancy('v1')).toMatchObject({ vacancyId: 'v1' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://api.test/api/v1/vacancies/v1/matches/latest');
  });

  it('parses the ApiError envelope (RESUME_NOT_PARSED)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ error: { code: 'RESUME_NOT_PARSED', message: 'parse first', status: 422 } }, 422),
        ),
    );
    const error = await authedClient()
      .analyzeMatch({ resumeId: 'r1', vacancyId: 'v1' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 422, code: 'RESUME_NOT_PARSED' });
  });
});
