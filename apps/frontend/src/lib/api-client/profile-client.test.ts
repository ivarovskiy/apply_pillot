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

describe('api client profile methods', () => {
  it('getProfile attaches the Authorization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ skills: [] }, 200));
    vi.stubGlobal('fetch', fetchMock);

    await authedClient().getProfile();

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/profile');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('updateProfile sends a PUT with the payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ headline: 'Engineer' }, 200));
    vi.stubGlobal('fetch', fetchMock);

    await authedClient().updateProfile({ headline: 'Engineer', location: 'Berlin' });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/profile');
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual({ headline: 'Engineer', location: 'Berlin' });
  });

  it('addProfileSkill posts and parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ id: 's1', name: 'TypeScript', level: null, category: null }, 201),
        ),
    );
    const skill = await authedClient().addProfileSkill({ name: 'TypeScript' });
    expect(skill).toMatchObject({ id: 's1', name: 'TypeScript' });
  });

  it('parses the ApiError envelope on a failed add', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ error: { code: 'VALIDATION', message: 'bad', status: 400 } }, 400),
        ),
    );
    const error = await authedClient()
      .addProfileExperience({ company: '', title: '', startDate: new Date(), bullets: [] })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION' });
  });
});
