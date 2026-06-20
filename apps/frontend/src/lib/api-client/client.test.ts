import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { ApiClientError } from './errors';

const jsonResponse = (body: unknown, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createApiClient', () => {
  it('returns the parsed body on success', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ status: 'ok', db: 'ok', redis: 'ok', version: '0.0.0' }, 200),
        ),
    );

    const api = createApiClient('http://api.test/api/v1');
    const health = await api.getHealth();

    expect(health).toEqual({ status: 'ok', db: 'ok', redis: 'ok', version: '0.0.0' });
  });

  it('throws ApiClientError populated from the ApiError envelope', async () => {
    const envelope = {
      error: { code: 'RESOURCE_NOT_FOUND', message: 'nope', status: 404, traceId: 't1' },
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(envelope, 404)));

    const api = createApiClient('http://api.test/api/v1');

    const error = await api.getHealth().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 404, code: 'RESOURCE_NOT_FOUND', traceId: 't1' });
  });

  it('throws a NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    const api = createApiClient('http://api.test/api/v1');

    await expect(api.getHealth()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
