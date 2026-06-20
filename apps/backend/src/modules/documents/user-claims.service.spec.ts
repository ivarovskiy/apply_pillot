import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { CreateUserClaimDto } from '@applypilot/shared-types';
import type { UserClaim } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { UserClaimsService } from './user-claims.service';

function row(overrides: Partial<UserClaim> = {}): UserClaim {
  return {
    id: 'claim-1',
    userId: 'user-1',
    text: 'I deployed Docker in a personal project',
    provenance: 'USER_PROVIDED_UNVERIFIED',
    source: 'USER_INPUT',
    evidenceFactIds: [],
    requirementId: null,
    vacancyId: null,
    matchResultId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  } as UserClaim;
}

interface Mocks {
  membership?: unknown;
  match?: unknown;
  found?: UserClaim | null;
}

function build(mocks: Mocks = {}): {
  service: UserClaimsService;
  create: jest.Mock;
  findMany: jest.Mock;
  update: jest.Mock;
} {
  const create = jest.fn().mockImplementation(({ data }) => Promise.resolve(row(data)));
  const findMany = jest.fn().mockResolvedValue([]);
  const update = jest.fn().mockResolvedValue(row());
  const prisma = {
    userVacancy: { findUnique: jest.fn().mockResolvedValue(mocks.membership ?? null) },
    matchResult: { findFirst: jest.fn().mockResolvedValue(mocks.match ?? null) },
    userClaim: {
      create,
      findMany,
      update,
      findFirst: jest.fn().mockResolvedValue(mocks.found ?? null),
    },
  } as unknown as PrismaService;
  return { service: new UserClaimsService(prisma), create, findMany, update };
}

const baseDto: CreateUserClaimDto = {
  text: 'I have hands-on Docker experience',
  provenance: 'USER_PROVIDED',
};

describe('UserClaimsService.create', () => {
  it('creates a USER_PROVIDED claim with source forced to USER_INPUT', async () => {
    const { service, create } = build();
    const dto = await service.create('user-1', baseDto);
    expect(dto.provenance).toBe('USER_PROVIDED');
    expect(dto.source).toBe('USER_INPUT');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ source: 'USER_INPUT', evidenceFactIds: [] }),
      }),
    );
  });

  it('creates a USER_PROVIDED_UNVERIFIED claim', async () => {
    const { service } = build();
    const dto = await service.create('user-1', {
      text: 'Familiar with Kubernetes from study',
      provenance: 'USER_PROVIDED_UNVERIFIED',
    });
    expect(dto.provenance).toBe('USER_PROVIDED_UNVERIFIED');
    expect(dto.source).toBe('USER_INPUT');
  });

  it('rejects a non-manual provenance such as VERIFIED', async () => {
    const { service, create } = build();
    await expect(
      service.create('user-1', { ...baseDto, provenance: 'VERIFIED' as never }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('never persists a GENERATOR source (source is always forced server-side)', async () => {
    const { service, create } = build();
    await service.create('user-1', { ...baseDto, source: 'GENERATOR' } as never);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ source: 'USER_INPUT' }) }),
    );
  });

  it('rejects a non-owned vacancyId with 404', async () => {
    const { service } = build({ membership: null });
    await expect(
      service.create('user-1', { ...baseDto, vacancyId: '00000000-0000-0000-0000-000000000001' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a non-owned matchResultId with 404', async () => {
    const { service } = build({ membership: { id: 'm' }, match: null });
    await expect(
      service.create('user-1', {
        ...baseDto,
        matchResultId: '00000000-0000-0000-0000-000000000002',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('UserClaimsService list/get/remove', () => {
  it('list excludes soft-deleted claims', async () => {
    const { service, findMany } = build();
    await service.list('user-1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1', deletedAt: null } }),
    );
  });

  it('get returns 404 for a non-owned claim', async () => {
    const { service } = build({ found: null });
    await expect(service.get('user-1', 'claim-x')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('remove soft-deletes an owned claim', async () => {
    const { service, update } = build({ found: row() });
    await service.remove('user-1', 'claim-1');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'claim-1' },
        data: { deletedAt: expect.any(Date) },
      }),
    );
  });

  it('remove returns 404 for a non-owned claim', async () => {
    const { service } = build({ found: null });
    await expect(service.remove('user-1', 'claim-x')).rejects.toBeInstanceOf(NotFoundException);
  });
});
