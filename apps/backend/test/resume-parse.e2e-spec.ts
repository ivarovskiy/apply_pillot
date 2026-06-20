import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WorkerModule } from '../src/worker.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';
import { makeDocx, makePdf, putToPresigned } from './fixtures';

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('Resume parse pipeline (e2e)', () => {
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
    const email = `parse-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return res.body.tokens.accessToken as string;
  }

  /** Register an upload and PUT the fixture bytes to MinIO via the presigned URL. */
  async function uploadAndStore(
    token: string,
    contentType: string,
    filename: string,
    body: Buffer,
  ): Promise<string> {
    const reg = await request(server())
      .post('/api/v1/resumes/upload')
      .set({ Authorization: `Bearer ${token}` })
      .send({ filename, contentType, size: body.length });
    await putToPresigned(reg.body.upload.url, contentType, body);
    return reg.body.resumeId as string;
  }

  async function waitForJobDone(jobId: string, auth: Record<string, string>): Promise<string> {
    for (let i = 0; i < 80; i += 1) {
      const res = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
      if (res.status === 200 && (res.body.status === 'COMPLETED' || res.body.status === 'FAILED')) {
        return res.body.status as string;
      }
      await sleep(250);
    }
    throw new Error('job did not finish in time');
  }

  it('rejects unauthenticated parse with 401', async () => {
    const res = await request(server()).post(
      '/api/v1/resumes/00000000-0000-0000-0000-000000000000/parse',
    );
    expect(res.status).toBe(401);
  });

  it('parses a PDF resume from extracted text and is idempotent', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const pdf = await makePdf(['ApplyPilotPdfFixture', 'SeniorEngineer', 'GoRust']);
    const resumeId = await uploadAndStore(token, PDF, 'cv.pdf', pdf);

    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    expect(accepted.status).toBe(202);
    const jobId = accepted.body.jobId as string;

    expect(await waitForJobDone(jobId, auth)).toBe('COMPLETED');

    const parseStatus = await request(server())
      .get(`/api/v1/resumes/${resumeId}/parse-status`)
      .set(auth);
    expect(parseStatus.body.status).toBe('PARSED');
    expect(parseStatus.body.factsCount).toBeGreaterThan(0);

    const resume = await request(server()).get(`/api/v1/resumes/${resumeId}`).set(auth);
    expect(resume.body.status).toBe('PARSED');
    expect(resume.body.parsedContent.source).toBe('stub');
    const factsText = resume.body.parsedContent.facts
      .map((f: { text: string }) => f.text)
      .join(' ');
    expect(factsText).toContain('ApplyPilotPdfFixture');

    // Repeated parse after completion is idempotent.
    const again = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    expect(again.status).toBe(200);
    expect(again.body.status).toBe('PARSED');
  });

  it('parses a DOCX resume from extracted text', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const docx = await makeDocx(['ApplyPilotDocxFixture', 'GoDeveloper']);
    const resumeId = await uploadAndStore(token, DOCX, 'cv.docx', docx);

    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    const jobId = accepted.body.jobId as string;
    expect(await waitForJobDone(jobId, auth)).toBe('COMPLETED');

    const resume = await request(server()).get(`/api/v1/resumes/${resumeId}`).set(auth);
    expect(resume.body.status).toBe('PARSED');
    const factsText = resume.body.parsedContent.facts
      .map((f: { text: string }) => f.text)
      .join(' ');
    expect(factsText).toContain('ApplyPilotDocxFixture');
  });

  it('fails closed when the stored file has no extractable text', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const emptyPdf = await makePdf([]); // valid PDF, no text
    const resumeId = await uploadAndStore(token, PDF, 'empty.pdf', emptyPdf);

    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    const jobId = accepted.body.jobId as string;
    expect(await waitForJobDone(jobId, auth)).toBe('FAILED');

    const job = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
    expect(job.body.error).toContain('empty');

    const parseStatus = await request(server())
      .get(`/api/v1/resumes/${resumeId}/parse-status`)
      .set(auth);
    expect(parseStatus.body.status).toBe('PARSE_FAILED');
  });

  it('does not let a second user parse or view another user job (404)', async () => {
    const tokenA = await registerUser();
    const authA = { Authorization: `Bearer ${tokenA}` };
    const pdf = await makePdf(['OwnerOnly']);
    const resumeId = await uploadAndStore(tokenA, PDF, 'cv.pdf', pdf);
    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(authA);
    const jobId = accepted.body.jobId as string;

    const tokenB = await registerUser();
    const authB = { Authorization: `Bearer ${tokenB}` };

    const parseAsB = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(authB);
    expect(parseAsB.status).toBe(404);

    const jobAsB = await request(server()).get(`/api/v1/jobs/${jobId}`).set(authB);
    expect(jobAsB.status).toBe(404);
  });
});
