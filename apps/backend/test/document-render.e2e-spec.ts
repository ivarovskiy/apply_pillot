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

describe('Document rendering + download (e2e)', () => {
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
    const email = `render-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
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
    return request(server()).post('/api/v1/documents/generate/resume').set(auth).send(body);
  }

  it('rejects unauthenticated render with 401', async () => {
    const res = await request(server())
      .post('/api/v1/documents/versions/00000000-0000-0000-0000-000000000000/render')
      .send({ format: 'HTML' });
    expect(res.status).toBe(401);
  });

  it('renders DOCX + HTML for a verified version and downloads them; rendering adds no claims', async () => {
    const auth = await registerUser();
    const { vacancyId, resumeId, matchResultId } = await setup(auth);

    const gen = await generate(auth, {
      vacancyId,
      resumeId,
      matchResultId,
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    const versionId = gen.body.id as string;
    const claimsBefore = gen.body.content.claims.length as number;
    const contentHashBefore = gen.body.contentHash as string;

    await request(server())
      .post(`/api/v1/documents/versions/${versionId}/approve`)
      .set(auth)
      .expect(200);

    // Unrendered → download 409.
    const early = await request(server())
      .get(`/api/v1/documents/versions/${versionId}/download`)
      .set(auth);
    expect(early.status).toBe(409);
    expect(early.body.error.code).toBe('DOCUMENT_NOT_RENDERED');

    // Render DOCX.
    const docx = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/render`)
      .set(auth)
      .send({ format: 'DOCX', templateKey: 'default-resume', templateVersion: '1.0.0' });
    expect(docx.status).toBe(201);
    expect(docx.body.format).toBe('DOCX');
    expect(docx.body.fileKey).toContain(`documents/`);
    expect(docx.body.reviewRequired).toBe(false);

    // Download → presigned URL that actually serves the bytes.
    const dl = await request(server())
      .get(`/api/v1/documents/versions/${versionId}/download`)
      .set(auth);
    expect(dl.status).toBe(200);
    const fileRes = await fetch(dl.body.downloadUrl);
    expect(fileRes.ok).toBe(true);
    const bytes = Buffer.from(await fileRes.arrayBuffer());
    expect(bytes.subarray(0, 2).toString('latin1')).toBe('PK'); // docx zip

    // Render HTML and confirm content, no review marker for a submittable version.
    const htmlRender = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/render`)
      .set(auth)
      .send({ format: 'HTML' });
    expect(htmlRender.status).toBe(201);
    const htmlDl = await request(server())
      .get(`/api/v1/documents/versions/${versionId}/download`)
      .set(auth);
    const htmlBody = await (await fetch(htmlDl.body.downloadUrl)).text();
    expect(htmlBody).toContain('<h2>');
    expect(htmlBody).not.toContain('NEEDS REVIEW');

    // Rendering changed only fileKey/renderParams — claims + contentHash unchanged.
    const after = await request(server()).get(`/api/v1/documents/versions/${versionId}`).set(auth);
    expect(after.body.content.claims.length).toBe(claimsBefore);
    expect(after.body.contentHash).toBe(contentHashBefore);
    expect(after.body.verificationStatus).toBe('VERIFIED');
    expect(after.body.status).toBe('APPROVED');

    // Non-owner cannot render or download.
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

  it('renders a NEEDS_REVIEW version only with the review marker and still cannot approve it', async () => {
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
    const versionId = gen.body.id as string;
    expect(gen.body.verificationStatus).toBe('FAILED');

    const render = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/render`)
      .set(auth)
      .send({ format: 'HTML' });
    expect(render.status).toBe(201);
    expect(render.body.reviewRequired).toBe(true);

    const dl = await request(server())
      .get(`/api/v1/documents/versions/${versionId}/download`)
      .set(auth);
    const htmlBody = await (await fetch(dl.body.downloadUrl)).text();
    expect(htmlBody).toContain('NEEDS REVIEW');

    const approve = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/approve`)
      .set(auth);
    expect(approve.status).toBe(422);
    expect(approve.body.error.code).toBe('DOCUMENT_NOT_VERIFIED');
  }, 120000);
});
