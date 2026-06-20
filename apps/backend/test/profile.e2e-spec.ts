import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

describe('Profile (e2e)', () => {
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
    const email = `profile-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return res.body.tokens.accessToken as string;
  }

  it('rejects unauthenticated GET /profile with 401', async () => {
    const res = await request(server()).get('/api/v1/profile');
    expect(res.status).toBe(401);
  });

  it('runs the full profile lifecycle for an authenticated user', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };

    // empty/default profile
    const empty = await request(server()).get('/api/v1/profile').set(auth);
    expect(empty.status).toBe(200);
    expect(empty.body).toMatchObject({ headline: null, skills: [], experiences: [] });

    // PUT creates/updates
    const updated = await request(server())
      .put('/api/v1/profile')
      .set(auth)
      .send({ headline: 'Senior Engineer', location: 'Remote', links: { github: 'https://gh/x' } });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({ headline: 'Senior Engineer', location: 'Remote' });

    // facts
    const skill = await request(server())
      .post('/api/v1/profile/skills')
      .set(auth)
      .send({ name: 'Go', level: 'expert' });
    expect(skill.status).toBe(201);
    expect(skill.body).toMatchObject({ name: 'Go', level: 'expert' });

    const experience = await request(server())
      .post('/api/v1/profile/experience')
      .set(auth)
      .send({ company: 'Acme', title: 'SWE', startDate: '2021-01-01', bullets: ['Built X'] });
    expect(experience.status).toBe(201);
    expect(experience.body).toMatchObject({ company: 'Acme', bullets: ['Built X'] });

    const education = await request(server())
      .post('/api/v1/profile/education')
      .set(auth)
      .send({ institution: 'MIT', degree: 'BSc', field: 'CS' });
    expect(education.status).toBe(201);
    expect(education.body).toMatchObject({ institution: 'MIT' });

    const certification = await request(server())
      .post('/api/v1/profile/certifications')
      .set(auth)
      .send({ name: 'AWS SA', issuer: 'Amazon' });
    expect(certification.status).toBe(201);
    expect(certification.body).toMatchObject({ name: 'AWS SA' });

    // GET returns nested facts
    const full = await request(server()).get('/api/v1/profile').set(auth);
    expect(full.status).toBe(200);
    expect(full.body.skills).toHaveLength(1);
    expect(full.body.experiences).toHaveLength(1);
    expect(full.body.educations).toHaveLength(1);
    expect(full.body.certifications).toHaveLength(1);
  });

  it('rejects an invalid profile payload with 400', async () => {
    const token = await registerUser();
    const res = await request(server())
      .post('/api/v1/profile/experience')
      .set({ Authorization: `Bearer ${token}` })
      .send({ title: 'no company' });
    expect(res.status).toBe(400);
  });

  it('does not leak one user profile data to another user', async () => {
    const tokenA = await registerUser();
    await request(server())
      .post('/api/v1/profile/skills')
      .set({ Authorization: `Bearer ${tokenA}` })
      .send({ name: 'SecretSkill' });

    const tokenB = await registerUser();
    const res = await request(server())
      .get('/api/v1/profile')
      .set({ Authorization: `Bearer ${tokenB}` });

    expect(res.status).toBe(200);
    expect(res.body.skills).toHaveLength(0);
  });
});
