import { ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { CreateApplicationDto } from '@applypilot/shared-types';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { ApplicationsService } from './applications.service';

function docVersion(overrides: Record<string, unknown> = {}): unknown {
  return {
    id: 'ver-resume',
    type: 'RESUME',
    version: 1,
    status: 'APPROVED',
    verificationStatus: 'VERIFIED',
    contentHash: 'sha256:c',
    snapshotHash: 'sha256:s',
    fileKey: null,
    series: { userId: 'user-1', deletedAt: null },
    ...overrides,
  };
}

interface Mocks {
  membership?: unknown;
  versions?: Record<string, unknown>; // versionId -> version row (or undefined → null)
  application?: unknown;
  events?: unknown[];
}

function build(mocks: Mocks = {}): {
  service: ApplicationsService;
  appCreate: jest.Mock;
  appUpdate: jest.Mock;
  eventCreate: jest.Mock;
} {
  const appCreate = jest.fn().mockImplementation(({ data }) =>
    Promise.resolve({
      id: 'app-1',
      appliedAt: null,
      notes: data.notes ?? null,
      submissionSnapshot: null,
      createdAt: new Date(),
      ...data,
    }),
  );
  const appUpdate = jest.fn().mockImplementation(({ where, data }) =>
    Promise.resolve({
      id: where.id,
      vacancyId: 'vac-1',
      resumeVersionId: 'ver-resume',
      coverLetterVersionId: null,
      currentStatus: data.currentStatus,
      appliedAt: data.appliedAt ?? null,
      notes: null,
      submissionSnapshot: data.submissionSnapshot ?? null,
      createdAt: new Date(),
    }),
  );
  const eventCreate = jest.fn().mockResolvedValue({});

  const tx = {
    application: { create: appCreate, update: appUpdate },
    applicationEvent: { create: eventCreate },
  };
  const prisma = {
    userVacancy: { findUnique: jest.fn().mockResolvedValue(mocks.membership ?? null) },
    documentVersion: {
      findUnique: jest
        .fn()
        .mockImplementation(({ where }) =>
          Promise.resolve(mocks.versions?.[where.id as string] ?? null),
        ),
    },
    application: {
      findFirst: jest.fn().mockResolvedValue(mocks.application ?? null),
      findMany: jest.fn().mockResolvedValue([]),
    },
    applicationEvent: { findMany: jest.fn().mockResolvedValue(mocks.events ?? []) },
    $transaction: jest.fn().mockImplementation((cb: (t: typeof tx) => unknown) => cb(tx)),
  } as unknown as PrismaService;

  return { service: new ApplicationsService(prisma), appCreate, appUpdate, eventCreate };
}

const baseCreate: CreateApplicationDto = { vacancyId: 'vac-1' };

describe('ApplicationsService.create', () => {
  it('rejects a non-member vacancy with 404', async () => {
    const { service } = build({ membership: null });
    await expect(service.create('user-1', baseCreate)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a DRAFT application with CREATED event when no docs are linked', async () => {
    const { service, eventCreate } = build({ membership: { id: 'm' } });
    const dto = await service.create('user-1', baseCreate);
    expect(dto.currentStatus).toBe('DRAFT');
    expect(eventCreate).toHaveBeenCalledTimes(1);
    expect(eventCreate.mock.calls[0][0].data.type).toBe('CREATED');
  });

  it('is READY and appends DOCUMENTS_LINKED when both approved docs are linked', async () => {
    const { service, eventCreate } = build({
      membership: { id: 'm' },
      versions: {
        'ver-resume': docVersion({ id: 'ver-resume', type: 'RESUME', status: 'APPROVED' }),
        'ver-cover': docVersion({ id: 'ver-cover', type: 'COVER_LETTER', status: 'APPROVED' }),
      },
    });
    const dto = await service.create('user-1', {
      vacancyId: 'vac-1',
      resumeVersionId: 'ver-resume',
      coverLetterVersionId: 'ver-cover',
    });
    expect(dto.currentStatus).toBe('READY');
    const types = eventCreate.mock.calls.map((c) => c[0].data.type);
    expect(types).toEqual(['CREATED', 'DOCUMENTS_LINKED']);
  });

  it('is DRAFT when linked docs exist but are not approved', async () => {
    const { service } = build({
      membership: { id: 'm' },
      versions: {
        'ver-resume': docVersion({ status: 'DRAFT' }),
        'ver-cover': docVersion({ id: 'ver-cover', type: 'COVER_LETTER', status: 'APPROVED' }),
      },
    });
    const dto = await service.create('user-1', {
      vacancyId: 'vac-1',
      resumeVersionId: 'ver-resume',
      coverLetterVersionId: 'ver-cover',
    });
    expect(dto.currentStatus).toBe('DRAFT');
  });

  it('rejects a non-owned document version with 404', async () => {
    const { service } = build({
      membership: { id: 'm' },
      versions: { 'ver-resume': docVersion({ series: { userId: 'user-2', deletedAt: null } }) },
    });
    await expect(
      service.create('user-1', { vacancyId: 'vac-1', resumeVersionId: 'ver-resume' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a wrong document type with 422', async () => {
    const { service } = build({
      membership: { id: 'm' },
      versions: { 'ver-resume': docVersion({ type: 'COVER_LETTER' }) },
    });
    await expect(
      service.create('user-1', { vacancyId: 'vac-1', resumeVersionId: 'ver-resume' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

const draftApp = {
  id: 'app-1',
  userId: 'user-1',
  vacancyId: 'vac-1',
  resumeVersionId: 'ver-resume',
  coverLetterVersionId: null,
  currentStatus: 'DRAFT',
  appliedAt: null,
  notes: null,
  submissionSnapshot: null,
};

describe('ApplicationsService.updateStatus', () => {
  it('returns 404 for a non-owned application', async () => {
    const { service } = build({ application: null });
    await expect(
      service.updateStatus('user-1', 'app-x', { status: 'READY' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects an invalid transition with 409', async () => {
    const { service } = build({ application: { ...draftApp, currentStatus: 'DRAFT' } });
    await expect(
      service.updateStatus('user-1', 'app-1', { status: 'SUBMITTED' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows DRAFT → READY and appends STATUS_CHANGED', async () => {
    const { service, eventCreate } = build({
      application: { ...draftApp, currentStatus: 'DRAFT' },
    });
    const dto = await service.updateStatus('user-1', 'app-1', { status: 'READY' });
    expect(dto.currentStatus).toBe('READY');
    expect(eventCreate.mock.calls[0][0].data.type).toBe('STATUS_CHANGED');
  });

  it('SUBMITTED requires an approved resume version (422 when not approved)', async () => {
    const { service } = build({
      application: { ...draftApp, currentStatus: 'READY' },
      versions: { 'ver-resume': docVersion({ status: 'DRAFT' }) },
    });
    await expect(
      service.updateStatus('user-1', 'app-1', { status: 'SUBMITTED' }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('SUBMITTED sets appliedAt + submissionSnapshot with exact ids and hashes', async () => {
    const { service, appUpdate, eventCreate } = build({
      application: { ...draftApp, currentStatus: 'READY' },
      versions: {
        'ver-resume': docVersion({
          status: 'APPROVED',
          contentHash: 'sha256:rc',
          snapshotHash: 'sha256:rs',
        }),
      },
    });
    const dto = await service.updateStatus('user-1', 'app-1', {
      status: 'SUBMITTED',
      note: 'done',
    });
    expect(dto.currentStatus).toBe('SUBMITTED');
    const data = appUpdate.mock.calls[0][0].data;
    expect(data.appliedAt).toBeInstanceOf(Date);
    expect(data.submissionSnapshot.resumeVersionId).toBe('ver-resume');
    expect(data.submissionSnapshot.resume.contentHash).toBe('sha256:rc');
    expect(eventCreate.mock.calls[0][0].data.type).toBe('SUBMITTED');
  });
});

describe('ApplicationsService.archive', () => {
  function withUpdateMany(count: number): {
    service: ApplicationsService;
    updateMany: jest.Mock;
  } {
    const updateMany = jest.fn().mockResolvedValue({ count });
    const prisma = { application: { updateMany } } as unknown as PrismaService;
    return { service: new ApplicationsService(prisma), updateMany };
  }

  it('soft-deletes an owned application (sets deletedAt, never hard-deletes)', async () => {
    const { service, updateMany } = withUpdateMany(1);
    await service.archive('user-1', 'app-1');
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'app-1', userId: 'user-1', deletedAt: null }),
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    );
  });

  it('returns 404 when the application is not owned or already archived', async () => {
    const { service } = withUpdateMany(0);
    await expect(service.archive('user-1', 'app-x')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ApplicationsService.events', () => {
  it('returns 404 for a non-owned application', async () => {
    const { service } = build({ application: null });
    await expect(service.events('user-1', 'app-x')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the timeline in the order the query yields (occurredAt ascending)', async () => {
    const t0 = new Date('2026-01-01T00:00:00.000Z');
    const t1 = new Date('2026-01-02T00:00:00.000Z');
    const { service } = build({
      application: draftApp,
      events: [
        {
          id: 'e1',
          type: 'CREATED',
          fromStatus: null,
          toStatus: 'DRAFT',
          note: null,
          metadata: null,
          occurredAt: t0,
        },
        {
          id: 'e2',
          type: 'STATUS_CHANGED',
          fromStatus: 'DRAFT',
          toStatus: 'READY',
          note: null,
          metadata: null,
          occurredAt: t1,
        },
      ],
    });
    const timeline = await service.events('user-1', 'app-1');
    expect(timeline.map((e) => e.id)).toEqual(['e1', 'e2']);
    expect(timeline.map((e) => e.type)).toEqual(['CREATED', 'STATUS_CHANGED']);
  });
});
