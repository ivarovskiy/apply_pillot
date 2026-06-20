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

describe('api client resume + job methods', () => {
  it('createResumeUpload posts with the Authorization header', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ resumeId: 'r1', status: 'UPLOAD_PENDING', upload: {} }, 201));
    vi.stubGlobal('fetch', fetchMock);

    await authedClient().createResumeUpload({
      filename: 'cv.pdf',
      contentType: 'application/pdf',
      size: 100,
    });

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/resumes/upload');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer access-1');
  });

  it('listResumes parses the response array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json([{ id: 'r1' }, { id: 'r2' }], 200)));
    const list = await authedClient().listResumes();
    expect(list).toHaveLength(2);
  });

  it('parseResume parses a 202 JobAccepted response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(json({ jobId: 'j1', jobType: 'PARSE_RESUME', status: 'QUEUED' }, 202)),
    );
    const result = await authedClient().parseResume('r1');
    expect(result).toMatchObject({ jobId: 'j1', jobType: 'PARSE_RESUME' });
  });

  it('getResumeParseStatus parses the response', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ resumeId: 'r1', status: 'PARSED', jobId: 'j1', factsCount: 3 }, 200),
        ),
    );
    const status = await authedClient().getResumeParseStatus('r1');
    expect(status).toMatchObject({ status: 'PARSED', factsCount: 3 });
  });

  it('getJob parses the response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ id: 'j1', status: 'COMPLETED' }, 200)));
    const job = await authedClient().getJob('j1');
    expect(job).toMatchObject({ id: 'j1', status: 'COMPLETED' });
  });

  it('parses the ApiError envelope on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          json({ error: { code: 'RESUME_NOT_FOUND', message: 'nope', status: 404 } }, 404),
        ),
    );
    const error = await authedClient()
      .getResume('missing')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 404, code: 'RESUME_NOT_FOUND' });
  });
});
