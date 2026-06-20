import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  const email = `auth-e2e-${Date.now()}@test.local`;
  const password = 'super-secret-1234';

  let access = '';
  let refresh = '';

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

  const url = (path: string): string => `/api/v1/auth${path}`;
  const server = () => app.getHttpServer();

  it('registers a new user and returns tokens', async () => {
    const res = await request(server()).post(url('/register')).send({ email, password });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email });
    expect(typeof res.body.tokens.accessToken).toBe('string');
    expect(typeof res.body.tokens.refreshToken).toBe('string');

    access = res.body.tokens.accessToken;
    refresh = res.body.tokens.refreshToken;
  });

  it('rejects duplicate registration with 409', async () => {
    const res = await request(server()).post(url('/register')).send({ email, password });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBeDefined();
  });

  it('rejects weak/invalid registration payloads with 400', async () => {
    const res = await request(server())
      .post(url('/register'))
      .send({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
  });

  it('logs in with valid credentials', async () => {
    const res = await request(server()).post(url('/login')).send({ email, password });
    expect(res.status).toBe(200);
    expect(typeof res.body.tokens.accessToken).toBe('string');
  });

  it('rejects login with wrong password (401)', async () => {
    const res = await request(server()).post(url('/login')).send({ email, password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('returns the current user for a valid access token', async () => {
    const res = await request(server()).get(url('/me')).set('Authorization', `Bearer ${access}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email });
  });

  it('rejects /me without a token (401)', async () => {
    const res = await request(server()).get(url('/me'));
    expect(res.status).toBe(401);
  });

  it('rotates the refresh token and invalidates the old one', async () => {
    const oldRefresh = refresh;

    const rotated = await request(server())
      .post(url('/refresh'))
      .send({ refreshToken: oldRefresh });
    expect(rotated.status).toBe(200);
    expect(typeof rotated.body.refreshToken).toBe('string');
    expect(rotated.body.refreshToken).not.toBe(oldRefresh);
    refresh = rotated.body.refreshToken;

    // Reusing the old (now rotated) token is rejected.
    const reused = await request(server()).post(url('/refresh')).send({ refreshToken: oldRefresh });
    expect(reused.status).toBe(401);
  });

  it('logout revokes the current refresh token', async () => {
    const loggedOut = await request(server()).post(url('/logout')).send({ refreshToken: refresh });
    expect(loggedOut.status).toBe(204);

    const afterLogout = await request(server())
      .post(url('/refresh'))
      .send({ refreshToken: refresh });
    expect(afterLogout.status).toBe(401);
  });
});
