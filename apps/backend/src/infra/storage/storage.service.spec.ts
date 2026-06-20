import { StorageService } from './storage.service';
import { AppConfigService } from '../../shared/config/config.service';

const config = {
  s3Endpoint: 'http://localhost:9000',
  s3Region: 'us-east-1',
  s3Bucket: 'applypilot',
  s3AccessKey: 'minioadmin',
  s3SecretKey: 'minioadmin',
  s3ForcePathStyle: true,
  uploadUrlTtl: 900,
} as unknown as AppConfigService;

describe('StorageService', () => {
  const storage = new StorageService(config);

  it('creates a presigned PUT url pointing at the bucket/key (offline)', async () => {
    const result = await storage.createPresignedUpload(
      'resumes/u1/r1/original.pdf',
      'application/pdf',
    );

    expect(result.method).toBe('PUT');
    expect(result.url).toContain('applypilot');
    expect(result.url).toContain('resumes/u1/r1/original.pdf');
    expect(result.url).toContain('X-Amz-Signature');
    expect(result.headers['content-type']).toBe('application/pdf');
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });
});
