import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { DocumentVersion } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { DocumentsService } from './documents.service';

function version(overrides: Partial<DocumentVersion> & { series?: unknown } = {}): unknown {
  return {
    id: 'ver-1',
    seriesId: 'series-1',
    type: 'RESUME',
    version: 1,
    status: 'DRAFT',
    verificationStatus: 'VERIFIED',
    content: {},
    contentHash: 'sha256:x',
    sourceSnapshot: {},
    snapshotHash: 'sha256:y',
    unverifiedClaimCount: 0,
    unverifiedClaims: null,
    templateKey: 'resume-default',
    templateVersion: 'resume@v1',
    renderParams: null,
    fileKey: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    series: { userId: 'user-1', deletedAt: null },
    ...overrides,
  };
}

function build(found: unknown): { service: DocumentsService; update: jest.Mock; tx: jest.Mock } {
  const update = jest.fn().mockReturnValue('p');
  const tx = jest.fn().mockResolvedValue([version({ status: 'APPROVED' })]);
  const prisma = {
    documentVersion: { findUnique: jest.fn().mockResolvedValue(found), update },
    generatedDocument: { update: jest.fn().mockReturnValue('p') },
    $transaction: tx,
  } as unknown as PrismaService;
  return { service: new DocumentsService(prisma), update, tx };
}

describe('DocumentsService.approveVersion', () => {
  it('returns 404 for an unknown version', async () => {
    const { service } = build(null);
    await expect(service.approveVersion('user-1', 'ver-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('returns 404 when the parent series belongs to another user', async () => {
    const { service } = build(version({ series: { userId: 'user-2', deletedAt: null } }));
    await expect(service.approveVersion('user-1', 'ver-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects an unverified version with 422 DOCUMENT_NOT_VERIFIED', async () => {
    const { service, tx } = build(
      version({ verificationStatus: 'FAILED', unverifiedClaimCount: 1, status: 'NEEDS_REVIEW' }),
    );
    await expect(service.approveVersion('user-1', 'ver-1')).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(tx).not.toHaveBeenCalled();
  });

  it('approves a verified version with no unverified claims', async () => {
    const { service, tx } = build(version());
    const dto = await service.approveVersion('user-1', 'ver-1');
    expect(tx).toHaveBeenCalled();
    expect(dto.status).toBe('APPROVED');
  });

  it('is idempotent for an already-approved version', async () => {
    const { service, tx } = build(version({ status: 'APPROVED' }));
    const dto = await service.approveVersion('user-1', 'ver-1');
    expect(tx).not.toHaveBeenCalled();
    expect(dto.status).toBe('APPROVED');
  });
});
