import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

const ZERO_UUID = '00000000-0000-0000-0000-000000000000';

describe('Documents + user claims (e2e)', () => {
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

  async function registerUser(): Promise<Record<string, string>> {
    const email = `docs-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return { Authorization: `Bearer ${res.body.tokens.accessToken as string}` };
  }

  it('rejects unauthenticated claim creation with 401', async () => {
    const res = await request(server())
      .post('/api/v1/user-claims')
      .send({ text: 'something', provenance: 'USER_PROVIDED' });
    expect(res.status).toBe(401);
  });

  it('supports the full user-claim lifecycle (create → list → get → delete)', async () => {
    const auth = await registerUser();

    const created = await request(server()).post('/api/v1/user-claims').set(auth).send({
      text: 'I have hands-on experience with Docker in personal deployment projects.',
      provenance: 'USER_PROVIDED_UNVERIFIED',
    });
    expect(created.status).toBe(201);
    expect(created.body.provenance).toBe('USER_PROVIDED_UNVERIFIED');
    expect(created.body.source).toBe('USER_INPUT');
    const claimId = created.body.id as string;

    const list = await request(server()).get('/api/v1/user-claims').set(auth);
    expect(list.body.map((c: { id: string }) => c.id)).toContain(claimId);

    const got = await request(server()).get(`/api/v1/user-claims/${claimId}`).set(auth);
    expect(got.status).toBe(200);
    expect(got.body.id).toBe(claimId);

    const del = await request(server()).delete(`/api/v1/user-claims/${claimId}`).set(auth);
    expect(del.status).toBe(204);

    const afterList = await request(server()).get('/api/v1/user-claims').set(auth);
    expect(afterList.body.map((c: { id: string }) => c.id)).not.toContain(claimId);

    const afterGet = await request(server()).get(`/api/v1/user-claims/${claimId}`).set(auth);
    expect(afterGet.status).toBe(404);
  });

  it('rejects an invalid (non-manual) provenance with 400', async () => {
    const auth = await registerUser();
    const res = await request(server())
      .post('/api/v1/user-claims')
      .set(auth)
      .send({ text: 'I am a verified senior engineer', provenance: 'VERIFIED' });
    expect(res.status).toBe(400);
  });

  it('does not let a second user access or delete the first user claim (404)', async () => {
    const authA = await registerUser();
    const created = await request(server())
      .post('/api/v1/user-claims')
      .set(authA)
      .send({ text: 'Owner-only claim about my projects', provenance: 'USER_PROVIDED' });
    const claimId = created.body.id as string;

    const authB = await registerUser();
    expect((await request(server()).get(`/api/v1/user-claims/${claimId}`).set(authB)).status).toBe(
      404,
    );
    expect(
      (await request(server()).delete(`/api/v1/user-claims/${claimId}`).set(authB)).status,
    ).toBe(404);
  });

  it('returns an empty document list for a new user and 404 for unknown document/version', async () => {
    const auth = await registerUser();

    const docs = await request(server()).get('/api/v1/documents').set(auth);
    expect(docs.status).toBe(200);
    expect(docs.body).toEqual([]);

    expect((await request(server()).get(`/api/v1/documents/${ZERO_UUID}`).set(auth)).status).toBe(
      404,
    );
    expect(
      (await request(server()).get(`/api/v1/documents/versions/${ZERO_UUID}`).set(auth)).status,
    ).toBe(404);
  });
});
