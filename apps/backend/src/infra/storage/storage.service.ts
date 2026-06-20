import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../shared/config/config.service';

export interface PresignedUpload {
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: Date;
}

/** S3-compatible (MinIO) storage. Bytes never pass through the API on upload —
 *  clients PUT directly to a presigned URL. The worker reads objects back via
 *  getObjectBuffer. The bucket name stays internal to this service. */
@Injectable()
export class StorageService {
  private readonly client: S3Client;

  constructor(private readonly config: AppConfigService) {
    this.client = new S3Client({
      endpoint: config.s3Endpoint,
      region: config.s3Region,
      forcePathStyle: config.s3ForcePathStyle,
      credentials: {
        accessKeyId: config.s3AccessKey,
        secretAccessKey: config.s3SecretKey,
      },
      // Avoid the flexible-checksum middleware (better MinIO compatibility and
      // it loads an algorithm via dynamic import that Jest's VM rejects).
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  async createPresignedUpload(key: string, contentType: string): Promise<PresignedUpload> {
    const ttl = this.config.uploadUrlTtl;
    const command = new PutObjectCommand({
      Bucket: this.config.s3Bucket,
      Key: key,
      ContentType: contentType,
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: ttl });
    return {
      url,
      method: 'PUT',
      headers: { 'content-type': contentType },
      expiresAt: new Date(Date.now() + ttl * 1000),
    };
  }

  /** Upload bytes the backend produced itself (e.g. a rendered document). */
  async putObject(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.s3Bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  /** Short-lived presigned GET so a client can download an object directly from storage. */
  async createPresignedDownload(
    key: string,
    downloadName?: string,
  ): Promise<{ url: string; expiresAt: Date }> {
    const ttl = this.config.uploadUrlTtl;
    const command = new GetObjectCommand({
      Bucket: this.config.s3Bucket,
      Key: key,
      ...(downloadName
        ? { ResponseContentDisposition: `attachment; filename="${downloadName}"` }
        : {}),
    });
    const url = await getSignedUrl(this.client, command, { expiresIn: ttl });
    return { url, expiresAt: new Date(Date.now() + ttl * 1000) };
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const output = await this.client.send(
      new GetObjectCommand({ Bucket: this.config.s3Bucket, Key: key }),
    );
    if (!output.Body) {
      throw new Error(`Storage object ${key} has no body`);
    }
    const bytes = await output.Body.transformToByteArray();
    return Buffer.from(bytes);
  }
}
