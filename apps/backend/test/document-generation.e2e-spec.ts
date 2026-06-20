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
  '- Experience with Redis',
].join('\n');

describe('Resume document generation (e2e)', () => {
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
    const email = `docgen-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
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

  async function uploadAndParseResume(auth: Record<string, string>): Promise<string> {
    const pdf = await makePdf(['TypeScript', 'PostgreSQL', 'Redis']);
    const reg = await request(server())
      .post('/api/v1/resumes/upload')
      .set(auth)
      .send({ filename: 'cv.pdf', contentType: PDF, size: pdf.length });
    await putToPresigned(reg.body.upload.url, PDF, pdf);
    const resumeId = reg.body.resumeId as string;
    const accepted = await request(server()).post(`/api/v1/resumes/${resumeId}/parse`).set(auth);
    expect(await waitForJobDone(accepted.body.jobId, auth)).toBe('COMPLETED');
    return resumeId;
  }

  async function importAndExtractVacancy(auth: Record<string, string>): Promise<string> {
    const imported = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw: `${VACANCY_PASTE}\nref ${Date.now()}-${Math.random()}` });
    const vacancyId = imported.body.id as string;
    const accepted = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(await waitForJobDone(accepted.body.jobId, auth)).toBe('COMPLETED');
    return vacancyId;
  }

  async function analyzeMatch(
    auth: Record<string, string>,
    vacancyId: string,
    resumeId: string,
  ): Promise<string> {
    const accepted = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(await waitForJobDone(accepted.body.jobId, auth)).toBe('COMPLETED');
    const job = await request(server()).get(`/api/v1/jobs/${accepted.body.jobId}`).set(auth);
    return job.body.result.refId as string;
  }

  it('rejects unauthenticated generation with 401', async () => {
    const res = await request(server()).post('/api/v1/documents/generate/resume').send({
      vacancyId: '00000000-0000-0000-0000-000000000000',
      resumeId: '00000000-0000-0000-0000-000000000000',
      matchResultId: '00000000-0000-0000-0000-000000000000',
      generationMode: 'AGGRESSIVE_GROUNDED',
    });
    expect(res.status).toBe(401);
  });

  it('generates, lists, reads and approves a verified AGGRESSIVE_GROUNDED resume; blocks an unverified one', async () => {
    const auth = await registerUser();
    const resumeId = await uploadAndParseResume(auth);
    const vacancyId = await importAndExtractVacancy(auth);
    const matchResultId = await analyzeMatch(auth, vacancyId, resumeId);

    // 1. Verified AGGRESSIVE_GROUNDED generation.
    const gen = await request(server())
      .post('/api/v1/documents/generate/resume')
      .set(auth)
      .send({ vacancyId, resumeId, matchResultId, generationMode: 'AGGRESSIVE_GROUNDED' });
    expect(gen.status).toBe(201);
    expect(gen.body.status).toBe('DRAFT');
    expect(gen.body.verificationStatus).toBe('VERIFIED');
    expect(gen.body.unverifiedClaimCount).toBe(0);
    expect(gen.body.content.submittable).toBe(true);
    // anti-fabrication: every claim usable in application, none learning/aspirational
    const claims = gen.body.content.claims as Array<{ claimPolicy: string; provenance: string }>;
    expect(claims.length).toBeGreaterThan(0);
    expect(claims.every((c) => c.claimPolicy === 'CAN_USE_IN_APPLICATION')).toBe(true);
    const verifiedVersionId = gen.body.id as string;

    // 2. Reads.
    const list = await request(server()).get('/api/v1/documents').set(auth);
    const seriesId = list.body[0].id as string;
    expect(list.body.length).toBe(1);

    const series = await request(server()).get(`/api/v1/documents/${seriesId}`).set(auth);
    expect(series.body.currentVersionId).toBe(verifiedVersionId);

    const version = await request(server())
      .get(`/api/v1/documents/versions/${verifiedVersionId}`)
      .set(auth);
    expect(version.body.id).toBe(verifiedVersionId);

    // 3. Approve the verified version (200).
    const approve = await request(server())
      .post(`/api/v1/documents/versions/${verifiedVersionId}/approve`)
      .set(auth);
    expect(approve.status).toBe(200);
    expect(approve.body.status).toBe('APPROVED');

    // 4. Manual unverified claim + USER_CONTROLLED_UNVERIFIED generation.
    const claimRes = await request(server()).post('/api/v1/user-claims').set(auth).send({
      text: 'Hands-on Docker experience in personal deployment projects',
      provenance: 'USER_PROVIDED_UNVERIFIED',
    });
    const userClaimId = claimRes.body.id as string;

    const unverifiedGen = await request(server())
      .post('/api/v1/documents/generate/resume')
      .set(auth)
      .send({
        vacancyId,
        resumeId,
        matchResultId,
        generationMode: 'USER_CONTROLLED_UNVERIFIED',
        userClaimIds: [userClaimId],
      });
    expect(unverifiedGen.status).toBe(201);
    expect(unverifiedGen.body.status).toBe('NEEDS_REVIEW');
    expect(unverifiedGen.body.verificationStatus).toBe('FAILED');
    expect(unverifiedGen.body.unverifiedClaimCount).toBeGreaterThan(0);
    expect(unverifiedGen.body.content.submittable).toBe(false);
    const unverifiedVersionId = unverifiedGen.body.id as string;

    // 5. Approval of the unverified version is blocked (422).
    const blocked = await request(server())
      .post(`/api/v1/documents/versions/${unverifiedVersionId}/approve`)
      .set(auth);
    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe('DOCUMENT_NOT_VERIFIED');

    // 6. Non-owner cannot read the document/version or generate from these inputs.
    const other = await registerUser();
    expect((await request(server()).get(`/api/v1/documents/${seriesId}`).set(other)).status).toBe(
      404,
    );
    expect(
      (await request(server()).get(`/api/v1/documents/versions/${verifiedVersionId}`).set(other))
        .status,
    ).toBe(404);
    const otherGen = await request(server())
      .post('/api/v1/documents/generate/resume')
      .set(other)
      .send({ vacancyId, resumeId, matchResultId, generationMode: 'AGGRESSIVE_GROUNDED' });
    expect(otherGen.status).toBe(404);
  }, 120000);
});
