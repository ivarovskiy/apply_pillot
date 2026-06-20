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

describe('api client vacancy methods', () => {
  it('importVacancy posts with the Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ id: 'v1', title: 'Eng' }, 201));
    vi.stubGlobal('fetch', fetchMock);

    await authedClient().importVacancy({ sourceType: 'PASTE', raw: 'x'.repeat(30) });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/vacancies/import');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('listVacancies parses the response array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'v1' }, { id: 'v2' }], 200)));
    expect(await authedClient().listVacancies()).toHaveLength(2);
  });

  it('getVacancy parses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'v1', title: 'Eng' }, 200)));
    expect(await authedClient().getVacancy('v1')).toMatchObject({ id: 'v1' });
  });

  it('extractVacancyRequirements parses a 202 JobAccepted response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ jobId: 'j1', jobType: 'EXTRACT_REQUIREMENTS', status: 'QUEUED' }, 202),
        ),
    );
    expect(await authedClient().extractVacancyRequirements('v1')).toMatchObject({
      jobType: 'EXTRACT_REQUIREMENTS',
    });
  });

  it('parses the ApiError envelope (VACANCY_DESCRIPTION_EMPTY)', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json(
            { error: { code: 'VACANCY_DESCRIPTION_EMPTY', message: 'empty', status: 422 } },
            422,
          ),
        ),
    );
    const error = await authedClient()
      .extractVacancyRequirements('v1')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 422, code: 'VACANCY_DESCRIPTION_EMPTY' });
  });
});
