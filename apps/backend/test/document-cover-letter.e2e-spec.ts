import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { WorkerModule } from '../src/worker.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';
import { makePdf, putToPresigned } from './fixtures';

const PDF = 'application/pdf';
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const VACANCY_PASTE = [
  'Senior Backend Engineer',
  'Requirements:',
  '- Must have experience with TypeScript',
  '- Knowledge of PostgreSQL',
].join('\n');

describe('Cover letter generation (e2e)', () => {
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

  async function registerUser(): Promise<Record<string, string>> {
    const email = `cover-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return { Authorization: `Bearer ${res.body.tokens.accessToken as string}` };
  }

  async function waitForJobDone(jobId: string, auth: Record<string, string>): Promise<string> {
    for (let i = 0; i < 120; i += 1) {
      const res = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
      if (res.status === 200 && (res.body.status === 'COMPLETED' || res.body.status === 'FAILED')) {
        return res.body.status as string;
      }
      await sleep(250);
    }
    throw new Error('job did not finish in time');
  }

  async function setup(
    auth: Record<string, string>,
  ): Promise<{ vacancyId: string; resumeId: string; matchResultId: string }> {
    const pdf = await makePdf(['TypeScript', 'PostgreSQL', 'Redis']);
    const reg = await request(server())
      .post('/api/v1/resumes/upload')
      .set(auth)
      .send({ filename: 'cv.pdf', contentType: PDF, size: pdf.length });
    await putToPresigned(reg.body.upload.url, PDF, pdf);
    const resumeId = reg.body.resumeId as string;
    const parse = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    expect(await waitForJobDone(parse.body.jobId, auth)).toBe('COMPLETED');

    const imported = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw: `${VACANCY_PASTE}\nref ${Date.now()}-${Math.random()}` });
    const vacancyId = imported.body.id as string;
    const extract = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(await waitForJobDone(extract.body.jobId, auth)).toBe('COMPLETED');

    const analyze = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(await waitForJobDone(analyze.body.jobId, auth)).toBe('COMPLETED');
    const job = await request(server()).get(`/api/v1/jobs/${analyze.body.jobId}`).set(auth);
    return { vacancyId, resumeId, matchResultId: job.body.result.refId as string };
  }

  function generate(auth: Record<string, string>, body: Record<string, unknown>) {
    return request(server()).post('/api/v1/documents/generate/cover-letter').set(auth).send(body);
  }

  it('rejects unauthenticated cover-letter generation with 401', async () => {
    const res = await request(server()).post('/api/v1/documents/generate/cover-letter').send({
      vacancyId: '00000000-0000-0000-0000-000000000000',
      resumeId: '00000000-0000-0000-0000-000000000000',
      matchResultId: '00000000-0000-0000-0000-000000000000',
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    expect(res.status).toBe(401);
  });

  it('generates, approves, renders and downloads a verified cover letter', async () => {
    const auth = await registerUser();
    const { vacancyId, resumeId, matchResultId } = await setup(auth);

    const gen = await generate(auth, {
      vacancyId,
      resumeId,
      matchResultId,
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    expect(gen.status).toBe(201);
    expect(gen.body.type).toBe('COVER_LETTER');
    expect(gen.body.status).toBe('DRAFT');
    expect(gen.body.verificationStatus).toBe('VERIFIED');
    expect(gen.body.content.type).toBe('COVER_LETTER');
    expect(gen.body.content.submittable).toBe(true);
    expect(gen.body.content.paragraphs.length).toBeGreaterThan(0);
    const claims = gen.body.content.claims as Array<{
      claimPolicy: string;
      evidenceFactIds: string[];
      userClaimId: string | null;
    }>;
    expect(claims.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION')).toBe(true);
    expect(claims.every((c) => c.evidenceFactIds.length > 0 || c.userClaimId !== null)).toBe(true);
    const versionId = gen.body.id as string;

    const list = await request(server()).get('/api/v1/documents').set(auth);
    expect(list.body.some((d: { type: string }) => d.type === 'COVER_LETTER')).toBe(true);
    const seriesId = list.body[0].id as string;
    expect((await request(server()).get(`/api/v1/documents/${seriesId}`).set(auth)).status).toBe(
      200,
    );
    expect(
      (await request(server()).get(`/api/v1/documents/versions/${versionId}`).set(auth)).status,
    ).toBe(200);

    expect(
      (await request(server()).post(`/api/v1/documents/versions/${versionId}/approve`).set(auth))
        .status,
    ).toBe(200);

    const render = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/render`)
      .set(auth)
      .send({ format: 'DOCX' });
    expect(render.status).toBe(201);
    expect(render.body.reviewRequired).toBe(false);

    const dl = await request(server())
      .get(`/api/v1/documents/versions/${versionId}/download`)
      .set(auth);
    expect(dl.status).toBe(200);
    const bytes = Buffer.from(await (await fetch(dl.body.downloadUrl)).arrayBuffer());
    expect(bytes.subarray(0, 2).toString('latin1')).toBe('PK');

    const other = await registerUser();
    expect(
      (
        await request(server())
          .post(`/api/v1/documents/versions/${versionId}/render`)
          .set(other)
          .send({ format: 'HTML' })
      ).status,
    ).toBe(404);
    expect(
      (await request(server()).get(`/api/v1/documents/versions/${versionId}/download`).set(other))
        .status,
    ).toBe(404);
  }, 120000);

  it('USER_CONTROLLED_UNVERIFIED cover letter is NEEDS_REVIEW/FAILED, renders with marker, and cannot be approved', async () => {
    const auth = await registerUser();
    const { vacancyId, resumeId, matchResultId } = await setup(auth);

    const claim = await request(server()).post('/api/v1/user-claims').set(auth).send({
      text: 'Hands-on Docker in personal projects',
      provenance: 'USER_PROVIDED_UNVERIFIED',
    });

    const gen = await generate(auth, {
      vacancyId,
      resumeId,
      matchResultId,
      generationMode: 'USER_CONTROLLED_UNVERIFIED',
      userClaimIds: [claim.body.id],
    });
    expect(gen.body.verificationStatus).toBe('FAILED');
    expect(gen.body.unverifiedClaimCount).toBeGreaterThan(0);
    expect(gen.body.content.submittable).toBe(false);
    const versionId = gen.body.id as string;

    const render = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/render`)
      .set(auth)
      .send({ format: 'HTML' });
    expect(render.body.reviewRequired).toBe(true);
    const html = await (
      await fetch(
        (await request(server()).get(`/api/v1/documents/versions/${versionId}/download`).set(auth))
          .body.downloadUrl,
      )
    ).text();
    expect(html).toContain('NEEDS REVIEW');

    const approve = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/approve`)
      .set(auth);
    expect(approve.status).toBe(422);
    expect(approve.body.error.code).toBe('DOCUMENT_NOT_VERIFIED');
  }, 120000);
});
