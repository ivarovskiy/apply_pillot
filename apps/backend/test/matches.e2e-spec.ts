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
  '- Must have experience with Kubernetes',
].join('\n');

describe('Matching pipeline (e2e)', () => {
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
    const email = `match-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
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

  /** Upload a PDF resume, run parse, and return the PARSED resume id. */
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

  /** Import a pasted vacancy without extraction; returns the vacancy id. */
  async function importVacancy(auth: Record<string, string>, raw: string): Promise<string> {
    const res = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw });
    return res.body.id as string;
  }

  /** Import + extract requirements; returns the normalized vacancy id. */
  async function importAndExtractVacancy(
    auth: Record<string, string>,
    raw: string,
  ): Promise<string> {
    const vacancyId = await importVacancy(auth, raw);
    const accepted = await request(server())
      .post(`/api/v1/vacancies/${vacancyId}/extract-requirements`)
      .set(auth);
    expect(await waitForJobDone(accepted.body.jobId, auth)).toBe('COMPLETED');
    return vacancyId;
  }

  it('rejects unauthenticated analyze with 401', async () => {
    const res = await request(server()).post('/api/v1/matches/analyze').send({
      vacancyId: '00000000-0000-0000-0000-000000000000',
      resumeId: '00000000-0000-0000-0000-000000000000',
    });
    expect(res.status).toBe(401);
  });

  it('analyzes a match end-to-end and exposes the score through the API', async () => {
    const auth = await registerUser();
    const resumeId = await uploadAndParseResume(auth);
    const vacancyId = await importAndExtractVacancy(auth, `${VACANCY_PASTE}\nref ${Date.now()}`);

    const accepted = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(accepted.status).toBe(202);
    expect(accepted.body.jobType).toBe('ANALYZE_MATCH');
    const jobId = accepted.body.jobId as string;

    expect(await waitForJobDone(jobId, auth)).toBe('COMPLETED');

    const job = await request(server()).get(`/api/v1/jobs/${jobId}`).set(auth);
    const matchId = job.body.result.refId as string;
    expect(matchId).toBeDefined();
    expect(typeof job.body.result.score).toBe('number');

    const match = await request(server()).get(`/api/v1/matches/${matchId}`).set(auth);
    expect(match.status).toBe(200);
    expect(typeof match.body.score).toBe('number');
    expect(match.body.scoringVersion).toBe('scoring@v1');
    expect(match.body.analysis.requirements.length).toBeGreaterThan(0);
    expect(match.body.analysis.covered.length).toBeGreaterThan(0);

    // Deterministic recommendations: the unmatched must-have (Kubernetes) → HIGH.
    expect(Array.isArray(match.body.analysis.recommendations)).toBe(true);
    const recs = match.body.analysis.recommendations as Array<{
      type: string;
      priority: string;
      claimPolicy: string;
      requirementId: string;
    }>;
    const high = recs.find((r) => r.priority === 'HIGH');
    expect(high).toBeDefined();
    expect(high?.type).toBe('ADD_EVIDENCE');
    expect(high?.claimPolicy).toBe('NEEDS_USER_EVIDENCE');
    expect(high?.requirementId).toBeDefined();
    // Anti-fabrication gate: nothing the engine emits is usable in a final document as-is.
    expect(recs.every((r) => r.claimPolicy !== 'CAN_USE_IN_APPLICATION')).toBe(true);

    const list = await request(server()).get('/api/v1/matches').set(auth);
    expect(list.body.map((m: { id: string }) => m.id)).toContain(matchId);

    const filtered = await request(server())
      .get(`/api/v1/matches?vacancyId=${vacancyId}`)
      .set(auth);
    expect(filtered.body.map((m: { id: string }) => m.id)).toContain(matchId);

    const latest = await request(server())
      .get(`/api/v1/vacancies/${vacancyId}/matches/latest`)
      .set(auth);
    expect(latest.status).toBe(200);
    expect(latest.body.id).toBe(matchId);

    // Repeated analyze is idempotent through inputHash → same MatchResult, 200.
    const again = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(matchId);
    // Same MatchResult → identical recommendations.
    expect(again.body.analysis.recommendations).toEqual(match.body.analysis.recommendations);
  }, 90000);

  it('does not let a second user analyze the first user resume or vacancy (404)', async () => {
    const authA = await registerUser();
    const resumeId = await uploadAndParseResume(authA);
    const vacancyId = await importAndExtractVacancy(authA, `${VACANCY_PASTE}\nowner ${Date.now()}`);

    const authB = await registerUser();
    const res = await request(server())
      .post('/api/v1/matches/analyze')
      .set(authB)
      .send({ vacancyId, resumeId });
    expect(res.status).toBe(404);
  }, 60000);

  it('returns 422 when the resume is not parsed', async () => {
    const auth = await registerUser();
    const pdf = await makePdf(['TypeScript']);
    const reg = await request(server())
      .post('/api/v1/resumes/upload')
      .set(auth)
      .send({ filename: 'cv.pdf', contentType: PDF, size: pdf.length });
    await putToPresigned(reg.body.upload.url, PDF, pdf);
    const resumeId = reg.body.resumeId as string; // uploaded, never parsed

    const vacancyId = await importAndExtractVacancy(
      auth,
      `${VACANCY_PASTE}\nunparsed ${Date.now()}`,
    );

    const res = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('RESUME_NOT_PARSED');
  }, 60000);

  it('returns 422 when the vacancy is not normalized', async () => {
    const auth = await registerUser();
    const resumeId = await uploadAndParseResume(auth);
    const vacancyId = await importVacancy(auth, `${VACANCY_PASTE}\nunnormalized ${Date.now()}`);

    const res = await request(server())
      .post('/api/v1/matches/analyze')
      .set(auth)
      .send({ vacancyId, resumeId });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VACANCY_NOT_NORMALIZED');
  }, 60000);
});
