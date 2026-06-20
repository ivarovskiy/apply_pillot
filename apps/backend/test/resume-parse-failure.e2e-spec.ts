import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WorkerModule } from '../src/worker.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';
import { RESUME_PARSE_PROVIDER } from '../src/modules/resumes/parse/resume-parse.provider';
import { makePdf, putToPresigned } from './fixtures';

const PDF = 'application/pdf';
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('Resume parse failure (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Valid file + extraction succeed, but the parse provider returns invalid
    // output, exercising the runner's fail-closed validation end-to-end.
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] })
      .overrideProvider(RESUME_PARSE_PROVIDER)
      .useValue({ parse: () => Promise.resolve({ not: 'valid resume-parsed' }) })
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

  it('marks the resume PARSE_FAILED and the job FAILED on invalid parser output', async () => {
    const email = `parsefail-${Date.now()}@test.local`;
    const reg = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    const auth = { Authorization: `Bearer ${reg.body.tokens.accessToken}` };

    const pdf = await makePdf(['SomeRealText']);
    const upload = await request(server())
      .post('/api/v1/resumes/upload')
      .set(auth)
      .send({ filename: 'cv.pdf', contentType: PDF, size: pdf.length });
    const resumeId = upload.body.resumeId as string;
    await putToPresigned(upload.body.upload.url, PDF, pdf);

    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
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

    const parseStatus = await request(server())
      .get(`/api/v1/resumes/${resumeId}/parse-status`)
      .set(auth);
    expect(parseStatus.body.status).toBe('PARSE_FAILED');
  });
});
