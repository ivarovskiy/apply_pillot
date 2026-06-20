import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WorkerModule } from '../src/worker.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';
import { VACANCY_EXTRACT_PROVIDER } from '../src/modules/vacancies/extract/vacancy-requirement.provider';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('Vacancy extraction failure (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Override the extractor to return invalid output → runner fails closed.
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] })
      .overrideProvider(VACANCY_EXTRACT_PROVIDER)
      .useValue({ extract: () => Promise.resolve({ not: 'valid vacancy-normalized' }) })
      .compile();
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

  it('marks the job FAILED and leaves Vacancy.normalized null on invalid output', async () => {
    const email = `vacextfail-${Date.now()}@test.local`;
    const reg = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    const auth = { Authorization: `Bearer ${reg.body.tokens.accessToken}` };

    const imported = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw: `Requirements:\n- Node.js experience ${Date.now()}` });
    const vacancyId = imported.body.id as string;

    const accepted = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    const jobId = accepted.body.jobId as string;

    let status = '';
    for (let i = 0; i < 80; i += 1) {
      const res = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
      if (res.body.status === 'COMPLETED' || res.body.status === 'FAILED') {
        status = res.body.status;
        break;
      }
      await sleep(250);
    }

    expect(status).toBe('FAILED');

    const job = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
    expect(job.body.error).toContain('validation');

    const vacancy = await request(server()).get(`/api/v1/vacancies/${vacancyId}`).set(auth);
    expect(vacancy.body.requirementsCount).toBe(0); // normalized stayed null
  });
});
