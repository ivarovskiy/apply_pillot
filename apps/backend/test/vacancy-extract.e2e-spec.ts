import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WorkerModule } from '../src/worker.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const EXTRACT_PASTE = [
  'Senior Backend Engineer',
  'Requirements:',
  '- 5 years experience with TypeScript',
  '- Knowledge of PostgreSQL and Redis',
  '- Must have experience with Node.js',
].join('\n');

describe('Vacancy requirement extraction (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => app.getHttpServer();

  async function registerUser(): Promise<string> {
    const email = `vacext-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return res.body.tokens.accessToken as string;
  }

  async function importPaste(auth: Record<string, string>, raw: string): Promise<string> {
    const res = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw });
    return res.body.id as string;
  }

  async function waitForJobDone(jobId: string, auth: Record<string, string>): Promise<string> {
    for (let i = 0; i < 80; i += 1) {
      const res = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
      if (res.status === 200 && (res.body.status === 'COMPLETED' || res.body.status === 'FAILED')) {
        return res.body.status as string;
      }
      await sleep(250);
    }
    throw new Error('job did not finish');
  }

  it('rejects unauthenticated extraction with 401', async () => {
    const res = await request(server()).post(
      '/api/v1/vacancies/00000000-0000-0000-0000-000000000000/extract-requirements',
    );
    expect(res.status).toBe(401);
  });

  it('extracts requirements end-to-end and is idempotent', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const vacancyId = await importPaste(auth, `${EXTRACT_PASTE}\nref ${Date.now()}`);

    const accepted = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(accepted.status).toBe(202);
    expect(accepted.body.jobType).toBe('EXTRACT_REQUIREMENTS');
    const jobId = accepted.body.jobId as string;

    expect(await waitForJobDone(jobId, auth)).toBe('COMPLETED');

    const job = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
    expect(job.body.result.requirementsCount).toBeGreaterThan(0);

    const vacancy = await request(server()).get(`/api/v1/vacancies/${vacancyId}`).set(auth);
    expect(vacancy.body.requirementsCount).toBeGreaterThan(0);

    // Repeated extraction after completion is idempotent (200).
    const again = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(again.status).toBe(200);
    expect(again.body.requirementsCount).toBeGreaterThan(0);
  });

  it('returns 422 for a URL vacancy with empty description', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const imported = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'URL', url: `https://example.com/job/${Date.now()}` });
    const vacancyId = imported.body.id as string;

    const res = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VACANCY_DESCRIPTION_EMPTY');
  });

  it('does not let a non-member extract another user vacancy (404)', async () => {
    const tokenA = await registerUser();
    const vacancyId = await importPaste(
      { Authorization: `Bearer ${tokenA}` },
      `${EXTRACT_PASTE}\nowner ${Date.now()}`,
    );

    const tokenB = await registerUser();
    const res = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set({ Authorization: `Bearer ${tokenB}` });
    expect(res.status).toBe(404);
  });
});
