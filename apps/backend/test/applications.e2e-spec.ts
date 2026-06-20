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

describe('Applications tracker (e2e)', () => {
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
    const email = `apps-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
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

  async function generate(
    auth: Record<string, string>,
    kind: 'resume' | 'cover-letter',
    body: Record<string, unknown>,
  ): Promise<string> {
    const res = await request(server())
      .post(`/api/v1/documents/generate/${kind}`)
      .set(auth)
      .send(body);
    return res.body.id as string;
  }

  async function approve(auth: Record<string, string>, versionId: string): Promise<number> {
    const res = await request(server())
      .post(`/api/v1/documents/versions/${versionId}/approve`)
      .set(auth);
    return res.status;
  }

  it('rejects unauthenticated application creation with 401', async () => {
    const res = await request(server())
      .post('/api/v1/applications')
      .send({ vacancyId: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(401);
  });

  it('tracks an application from READY through SUBMITTED with an immutable event timeline', async () => {
    const auth = await registerUser();
    const { vacancyId, resumeId, matchResultId } = await setup(auth);

    const base = { vacancyId, resumeId, matchResultId, generationMode: 'AGGRESSIVE_GROUNDED' };
    const resumeVersionId = await generate(auth, 'resume', base);
    expect(await approve(auth, resumeVersionId)).toBe(200);
    const coverVersionId = await generate(auth, 'cover-letter', base);
    expect(await approve(auth, coverVersionId)).toBe(200);

    // Create with both approved versions → READY.
    const created = await request(server()).post('/api/v1/applications').set(auth).send({
      vacancyId,
      resumeVersionId,
      coverLetterVersionId: coverVersionId,
      notes: 'Applied manually on company website',
    });
    expect(created.status).toBe(201);
    expect(created.body.currentStatus).toBe('READY');
    expect(created.body.resumeVersionId).toBe(resumeVersionId);
    const applicationId = created.body.id as string;

    // READY → SUBMITTED.
    const submitted = await request(server())
      .patch(`/api/v1/applications/${applicationId}/status`)
      .set(auth)
      .send({ status: 'SUBMITTED', note: 'Submitted via company website' });
    expect(submitted.status).toBe(200);
    expect(submitted.body.currentStatus).toBe('SUBMITTED');
    expect(submitted.body.appliedAt).not.toBeNull();

    const detail = await request(server()).get(`/api/v1/applications/${applicationId}`).set(auth);
    expect(detail.status).toBe(200);
    expect(detail.body.submissionSnapshot.resumeVersionId).toBe(resumeVersionId);
    expect(detail.body.submissionSnapshot.coverLetterVersionId).toBe(coverVersionId);
    expect(typeof detail.body.submissionSnapshot.resume.contentHash).toBe('string');
    expect(typeof detail.body.submissionSnapshot.resume.snapshotHash).toBe('string');

    const list = await request(server()).get('/api/v1/applications').set(auth);
    expect(list.body.map((a: { id: string }) => a.id)).toContain(applicationId);

    const events = await request(server())
      .get(`/api/v1/applications/${applicationId}/events`)
      .set(auth);
    expect(events.body.map((e: { type: string }) => e.type)).toEqual([
      'CREATED',
      'DOCUMENTS_LINKED',
      'SUBMITTED',
    ]);

    // Second user cannot access the application.
    const other = await registerUser();
    expect(
      (await request(server()).get(`/api/v1/applications/${applicationId}`).set(other)).status,
    ).toBe(404);
    expect(
      (await request(server()).get(`/api/v1/applications/${applicationId}/events`).set(other))
        .status,
    ).toBe(404);
  }, 120000);

  it('enforces transition, approval and document-type rules', async () => {
    const auth = await registerUser();
    const { vacancyId, resumeId, matchResultId } = await setup(auth);
    const base = { vacancyId, resumeId, matchResultId, generationMode: 'AGGRESSIVE_GROUNDED' };

    // A DRAFT application (no docs) cannot jump straight to SUBMITTED.
    const draft = await request(server())
      .post('/api/v1/applications')
      .set(auth)
      .send({ vacancyId });
    expect(draft.body.currentStatus).toBe('DRAFT');
    const badTransition = await request(server())
      .patch(`/api/v1/applications/${draft.body.id}/status`)
      .set(auth)
      .send({ status: 'SUBMITTED' });
    expect(badTransition.status).toBe(409);
    expect(badTransition.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Wrong document type → 422.
    const coverVersionId = await generate(auth, 'cover-letter', base);
    const wrongType = await request(server())
      .post('/api/v1/applications')
      .set(auth)
      .send({ vacancyId, resumeVersionId: coverVersionId });
    expect(wrongType.status).toBe(422);
    expect(wrongType.body.error.code).toBe('APPLICATION_DOCUMENT_TYPE_MISMATCH');

    // Submit with an unapproved (NEEDS_REVIEW) resume version → 422.
    const claim = await request(server())
      .post('/api/v1/user-claims')
      .set(auth)
      .send({ text: 'Docker hobby projects', provenance: 'USER_PROVIDED_UNVERIFIED' });
    const unverifiedResume = await generate(auth, 'resume', {
      ...base,
      generationMode: 'USER_CONTROLLED_UNVERIFIED',
      userClaimIds: [claim.body.id],
    });
    const appWithUnapproved = await request(server())
      .post('/api/v1/applications')
      .set(auth)
      .send({ vacancyId, resumeVersionId: unverifiedResume });
    expect(appWithUnapproved.body.currentStatus).toBe('DRAFT');
    expect(
      (
        await request(server())
          .patch(`/api/v1/applications/${appWithUnapproved.body.id}/status`)
          .set(auth)
          .send({ status: 'READY' })
      ).status,
    ).toBe(200);
    const submitUnapproved = await request(server())
      .patch(`/api/v1/applications/${appWithUnapproved.body.id}/status`)
      .set(auth)
      .send({ status: 'SUBMITTED' });
    expect(submitUnapproved.status).toBe(422);
    expect(submitUnapproved.body.error.code).toBe('APPLICATION_DOCS_NOT_APPROVED');
  }, 120000);
});
