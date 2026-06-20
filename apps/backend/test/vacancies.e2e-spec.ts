import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

const PASTE_RAW =
  'Senior Fullstack Developer at Acme Corp. Remote. Build web apps with TypeScript.';

describe('Vacancies (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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
    const email = `vac-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return res.body.tokens.accessToken as string;
  }

  it('rejects unauthenticated import with 401', async () => {
    const res = await request(server())
      .post('/api/v1/vacancies/import')
      .send({ sourceType: 'PASTE', raw: PASTE_RAW });
    expect(res.status).toBe(401);
  });

  it('imports a paste, dedupes on repeat, lists and fetches it', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };
    const uniqueRaw = `${PASTE_RAW} ${Date.now()}`;

    const imported = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw: uniqueRaw });
    expect(imported.status).toBe(201);
    expect(imported.body).toMatchObject({ sourceType: 'PASTE', userState: 'SAVED' });
    const vacancyId = imported.body.id as string;

    // Repeated import is idempotent (same canonical vacancy + membership).
    const again = await request(server())
      .post('/api/v1/vacancies/import')
      .set(auth)
      .send({ sourceType: 'PASTE', raw: uniqueRaw });
    expect(again.body.id).toBe(vacancyId);

    const list = await request(server()).get('/api/v1/vacancies').set(auth);
    expect(list.body.filter((v: { id: string }) => v.id === vacancyId)).toHaveLength(1);

    const detail = await request(server()).get(`/api/v1/vacancies/${vacancyId}`).set(auth);
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({ id: vacancyId, sourceType: 'PASTE' });
  });

  it('imports a URL as metadata-only', async () => {
    const token = await registerUser();
    const url = `https://example.com/job/${Date.now()}`;
    const res = await request(server())
      .post('/api/v1/vacancies/import')
      .set({ Authorization: `Bearer ${token}` })
      .send({ sourceType: 'URL', url });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ sourceType: 'URL', url, userState: 'SAVED' });
  });

  it('hides another user vacancy until they import the same source', async () => {
    const tokenA = await registerUser();
    const sharedRaw = `${PASTE_RAW} shared-${Date.now()}`;
    const importedA = await request(server())
      .post('/api/v1/vacancies/import')
      .set({ Authorization: `Bearer ${tokenA}` })
      .send({ sourceType: 'PASTE', raw: sharedRaw });
    const vacancyId = importedA.body.id as string;

    const tokenB = await registerUser();
    const authB = { Authorization: `Bearer ${tokenB}` };

    // B has no membership → 404.
    const before = await request(server()).get(`/api/v1/vacancies/${vacancyId}`).set(authB);
    expect(before.status).toBe(404);

    // B imports the same source → shares the canonical vacancy + gets membership.
    const importedB = await request(server())
      .post('/api/v1/vacancies/import')
      .set(authB)
      .send({ sourceType: 'PASTE', raw: sharedRaw });
    expect(importedB.body.id).toBe(vacancyId);

    const after = await request(server()).get(`/api/v1/vacancies/${vacancyId}`).set(authB);
    expect(after.status).toBe(200);
  });

  it('rejects an invalid import with 400', async () => {
    const token = await registerUser();
    const res = await request(server())
      .post('/api/v1/vacancies/import')
      .set({ Authorization: `Bearer ${token}` })
      .send({ sourceType: 'PASTE', raw: 'short' });
    expect(res.status).toBe(400);
  });
});
