import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { createValidatorRegistry, registerCoreValidators } from '@applypilot/ai-contracts';
import type { DocumentContentResumeV1 } from '@applypilot/shared-types';
import { PrismaService } from '../../../infra/prisma/prisma.service';
import { StorageService } from '../../../infra/storage/storage.service';
import { DocxCoverLetterRenderer } from './docx-cover-letter.renderer';
import { DocxResumeRenderer } from './docx-resume.renderer';
import { HtmlCoverLetterRenderer } from './html-cover-letter.renderer';
import { HtmlResumeRenderer } from './html-resume.renderer';
import { RenderDocumentService } from './render-document.service';

const validContent: DocumentContentResumeV1 = {
  schemaVersion: 1,
  type: 'RESUME',
  generationMode: 'AGGRESSIVE_GROUNDED',
  submittable: true,
  sections: [
    {
      id: 'experience',
      title: 'Experience',
      items: [{ id: 'i1', text: 'Built X', claimIds: ['claim-1'] }],
    },
  ],
  claims: [
    {
      id: 'claim-1',
      text: 'Built X',
      provenance: 'VERIFIED',
      source: 'RESUME_EXTRACTION',
      claimPolicy: 'CAN_USE_IN_APPLICATION',
      evidenceFactIds: ['f1'],
      userClaimId: null,
      requirementId: null,
    },
  ],
};

function makeRegistry() {
  const registry = createValidatorRegistry();
  registerCoreValidators(registry);
  return registry;
}

function build(
  opts: {
    version?: unknown;
  } = {},
): {
  service: RenderDocumentService;
  putObject: jest.Mock;
  update: jest.Mock;
  presign: jest.Mock;
} {
  const putObject = jest.fn().mockResolvedValue(undefined);
  const update = jest.fn().mockResolvedValue({});
  const presign = jest
    .fn()
    .mockResolvedValue({ url: 'https://minio.local/signed', expiresAt: new Date() });
  const prisma = {
    documentVersion: {
      findUnique: jest.fn().mockResolvedValue(opts.version ?? null),
      update,
    },
  } as unknown as PrismaService;
  const storage = {
    putObject,
    createPresignedDownload: presign,
  } as unknown as StorageService;
  const service = new RenderDocumentService(
    prisma,
    storage,
    new HtmlResumeRenderer(),
    new DocxResumeRenderer(),
    new HtmlCoverLetterRenderer(),
    new DocxCoverLetterRenderer(),
    makeRegistry(),
  );
  return { service, putObject, update, presign };
}

function version(overrides: Record<string, unknown> = {}): unknown {
  return {
    id: 'ver-1',
    seriesId: 'series-1',
    verificationStatus: 'VERIFIED',
    status: 'APPROVED',
    content: validContent,
    fileKey: null,
    renderParams: null,
    series: { userId: 'user-1', deletedAt: null, type: 'RESUME' },
    ...overrides,
  };
}

describe('RenderDocumentService.render', () => {
  it('rejects a non-owned version with 404', async () => {
    const { service } = build({
      version: version({ series: { userId: 'user-2', deletedAt: null } }),
    });
    await expect(service.render('user-1', 'ver-1', { format: 'HTML' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects invalid stored content with 422', async () => {
    const { service, putObject } = build({ version: version({ content: { not: 'valid' } }) });
    await expect(service.render('user-1', 'ver-1', { format: 'HTML' })).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(putObject).not.toHaveBeenCalled();
  });

  it('stores the file and updates only fileKey + renderParams', async () => {
    const { service, putObject, update } = build({ version: version() });
    const res = await service.render('user-1', 'ver-1', { format: 'DOCX' });
    expect(putObject).toHaveBeenCalledWith(
      'documents/user-1/series-1/ver-1/DOCX/resume.docx',
      expect.any(Buffer),
      expect.stringContaining('wordprocessingml'),
    );
    const updateArg = update.mock.calls[0][0];
    expect(Object.keys(updateArg.data).sort()).toEqual(['fileKey', 'renderParams']);
    expect(res.fileKey).toBe('documents/user-1/series-1/ver-1/DOCX/resume.docx');
    expect(res.reviewRequired).toBe(false);
  });

  it('marks a non-submittable version as review-required', async () => {
    const draft = { ...validContent, submittable: false };
    const { service } = build({
      version: version({ content: draft, verificationStatus: 'FAILED', status: 'NEEDS_REVIEW' }),
    });
    const res = await service.render('user-1', 'ver-1', { format: 'HTML' });
    expect(res.reviewRequired).toBe(true);
  });
});

describe('RenderDocumentService.download', () => {
  it('returns 409 when the version has no fileKey', async () => {
    const { service } = build({ version: version({ fileKey: null }) });
    await expect(service.download('user-1', 'ver-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('returns a presigned URL when a file exists', async () => {
    const { service, presign } = build({
      version: version({
        fileKey: 'documents/user-1/series-1/ver-1/DOCX/resume.docx',
        renderParams: { format: 'DOCX' },
      }),
    });
    const res = await service.download('user-1', 'ver-1');
    expect(res.format).toBe('DOCX');
    expect(res.downloadUrl).toBe('https://minio.local/signed');
    expect(presign).toHaveBeenCalled();
  });

  it('rejects a non-owned version with 404', async () => {
    const { service } = build({
      version: version({ series: { userId: 'user-2', deletedAt: null } }),
    });
    await expect(service.download('user-1', 'ver-1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
