import 'reflect-metadata';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/shared/filters/all-exceptions.filter';

const PDF = 'application/pdf';

describe('Resumes (e2e)', () => {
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
    const email = `resume-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}@test.local`;
    const res = await request(server())
      .post('/api/v1/auth/register')
      .send({ email, password: 'super-secret-1234' });
    return res.body.tokens.accessToken as string;
  }

  it('rejects unauthenticated upload with 401', async () => {
    const res = await request(server())
      .post('/api/v1/resumes/upload')
      .send({ filename: 'cv.pdf', contentType: PDF, size: 1000 });
    expect(res.status).toBe(401);
  });

  it('registers an upload, lists it, and fetches it by id', async () => {
    const token = await registerUser();
    const auth = { Authorization: `Bearer ${token}` };

    const upload = await request(server())
      .post('/api/v1/resumes/upload')
      .set(auth)
      .send({ filename: 'cv.pdf', contentType: PDF, size: 12345 });
    expect(upload.status).toBe(201);
    expect(upload.body.status).toBe('UPLOAD_PENDING');
    expect(upload.body.upload.method).toBe('PUT');
    expect(typeof upload.body.upload.url).toBe('string');
    expect(upload.body.upload.url).toContain('http');
    expect(upload.body.upload.headers['content-type']).toBe(PDF);

    const resumeId = upload.body.resumeId as string;

    const list = await request(server()).get('/api/v1/resumes').set(auth);
    expect(list.status).toBe(200);
    expect(list.body.some((r: { id: string }) => r.id === resumeId)).toBe(true);

    const detail = await request(server()).get(`/api/v1/resumes/${resumeId}`).set(auth);
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      id: resumeId,
      originalName: 'cv.pdf',
      status: 'UPLOAD_PENDING',
    });
  });

  it('rejects an invalid content type with 400', async () => {
    const token = await registerUser();
    const res = await request(server())
      .post('/api/v1/resumes/upload')
      .set({ Authorization: `Bearer ${token}` })
      .send({ filename: 'cv.txt', contentType: 'text/plain', size: 1000 });
    expect(res.status).toBe(400);
  });

  it('rejects an oversized file with 400', async () => {
    const token = await registerUser();
    const res = await request(server())
      .post('/api/v1/resumes/upload')
      .set({ Authorization: `Bearer ${token}` })
      .send({ filename: 'cv.pdf', contentType: PDF, size: 999_999_999 });
    expect(res.status).toBe(400);
  });

  it('does not let a second user access the first user resume (404)', async () => {
    const tokenA = await registerUser();
    const upload = await request(server())
      .post('/api/v1/resumes/upload')
      .set({ Authorization: `Bearer ${tokenA}` })
      .send({ filename: 'cv.pdf', contentType: PDF, size: 1000 });
    const resumeId = upload.body.resumeId as string;

    const tokenB = await registerUser();
    const res = await request(server())
      .get(`/api/v1/resumes/${resumeId}`)
      .set({ Authorization: `Bearer ${tokenB}` });
    expect(res.status).toBe(404);
  });
});
