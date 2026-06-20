import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { DocumentsService } from './documents.service';

function build(opts: { series?: unknown; version?: unknown } = {}): DocumentsService {
  const prisma = {
    generatedDocument: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(opts.series ?? null),
    },
    documentVersion: {
      findUnique: jest.fn().mockResolvedValue(opts.version ?? null),
    },
  } as unknown as PrismaService;
  return new DocumentsService(prisma);
}

describe('DocumentsService.archive', () => {
  function withVersionMock() {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const versionDelete = jest.fn();
    const prisma = {
      generatedDocument: { updateMany },
      documentVersion: { delete: versionDelete, deleteMany: versionDelete },
    } as unknown as PrismaService;
    return { service: new DocumentsService(prisma), updateMany, versionDelete };
  }

  it('archives the series (soft-delete) and never touches immutable versions', async () => {
    const { service, updateMany, versionDelete } = withVersionMock();
    await service.archive('user-1', 'doc-1');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'doc-1', userId: 'user-1', deletedAt: null }),
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    );
    expect(versionDelete).not.toHaveBeenCalled();
  });

  it('returns 404 when the series is not owned or already archived', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = { generatedDocument: { updateMany } } as unknown as PrismaService;
    await expect(new DocumentsService(prisma).archive('user-1', 'x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('DocumentsService', () => {
  it('returns an empty list for a user with no documents', async () => {
    await expect(build().list('user-1')).resolves.toEqual([]);
  });

  it('get returns 404 for a non-owned / missing document', async () => {
    await expect(build({ series: null }).get('user-1', 'doc-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getVersion returns 404 when the version does not exist', async () => {
    await expect(build({ version: null }).getVersion('user-1', 'ver-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getVersion returns 404 when the parent series belongs to another user', async () => {
    const version = { id: 'ver-1', series: { userId: 'user-2', deletedAt: null } };
    await expect(build({ version }).getVersion('user-1', 'ver-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
