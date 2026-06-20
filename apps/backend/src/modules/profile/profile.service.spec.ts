import { NotFoundException } from '@nestjs/common';
import { AddExperienceSchema, AddSkillSchema, UpdateProfileSchema } from '@applypilot/shared-types';
import { ProfileService } from './profile.service';
import { PrismaService } from '../../infra/prisma/prisma.service';

describe('ProfileService child deletes', () => {
  it('removeSkill hard-deletes only a skill belonging to the user profile', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = { profileSkill: { deleteMany } } as unknown as PrismaService;
    await new ProfileService(prisma).removeSkill('user-1', 'skill-1');
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'skill-1', profile: { userId: 'user-1' } },
    });
  });

  it('removeCertification throws 404 when nothing was deleted (not owned)', async () => {
    const deleteMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = { profileCertification: { deleteMany } } as unknown as PrismaService;
    await expect(
      new ProfileService(prisma).removeCertification('user-1', 'x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

interface PrismaMock {
  profile: { findUnique: jest.Mock; upsert: jest.Mock };
  profileSkill: { create: jest.Mock };
  profileExperience: { create: jest.Mock };
}

function makePrisma(overrides: Partial<PrismaMock> = {}): {
  prisma: PrismaService;
  mock: PrismaMock;
} {
  const mock: PrismaMock = {
    profile: { findUnique: jest.fn(), upsert: jest.fn() },
    profileSkill: { create: jest.fn() },
    profileExperience: { create: jest.fn() },
    ...overrides,
  };
  return { prisma: mock as unknown as PrismaService, mock };
}

describe('ProfileService', () => {
  it('returns an empty default profile when none exists, scoped by userId', async () => {
    const { prisma, mock } = makePrisma();
    mock.profile.findUnique.mockResolvedValue(null);
    const service = new ProfileService(prisma);

    const result = await service.getProfile('user-1');

    expect(mock.profile.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' } }),
    );
    expect(result).toEqual({
      headline: null,
      summary: null,
      location: null,
      links: null,
      skills: [],
      experiences: [],
      educations: [],
      certifications: [],
    });
  });

  it('maps a stored profile with nested facts', async () => {
    const { prisma, mock } = makePrisma();
    mock.profile.findUnique.mockResolvedValue({
      id: 'p1',
      userId: 'user-1',
      headline: 'Engineer',
      summary: null,
      location: null,
      links: { github: 'https://gh/x' },
      skills: [{ id: 's1', name: 'Go', level: null, category: null }],
      experiences: [],
      educations: [],
      certifications: [],
    });
    const service = new ProfileService(prisma);

    const result = await service.getProfile('user-1');

    expect(result.headline).toBe('Engineer');
    expect(result.links).toEqual({ github: 'https://gh/x' });
    expect(result.skills).toHaveLength(1);
    expect(result.skills[0]?.name).toBe('Go');
  });

  it('upserts the profile scoped by userId', async () => {
    const { prisma, mock } = makePrisma();
    mock.profile.upsert.mockResolvedValue({ id: 'p1' });
    mock.profile.findUnique.mockResolvedValue(null);
    const service = new ProfileService(prisma);

    await service.upsertProfile('user-1', { headline: 'New' });

    expect(mock.profile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        create: { userId: 'user-1', headline: 'New' },
        update: { headline: 'New' },
      }),
    );
  });

  it('ensures a profile then creates a skill', async () => {
    const { prisma, mock } = makePrisma();
    mock.profile.upsert.mockResolvedValue({ id: 'p1' });
    mock.profileSkill.create.mockResolvedValue({
      id: 's1',
      name: 'Go',
      level: 'expert',
      category: null,
    });
    const service = new ProfileService(prisma);

    const skill = await service.addSkill('user-1', { name: 'Go', level: 'expert' });

    expect(mock.profile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-1' }, create: { userId: 'user-1' } }),
    );
    expect(mock.profileSkill.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ profileId: 'p1', name: 'Go' }) }),
    );
    expect(skill).toEqual({ id: 's1', name: 'Go', level: 'expert', category: null });
  });

  it('creates an experience with bullets', async () => {
    const { prisma, mock } = makePrisma();
    mock.profile.upsert.mockResolvedValue({ id: 'p1' });
    const start = new Date('2021-01-01T00:00:00.000Z');
    mock.profileExperience.create.mockResolvedValue({
      id: 'e1',
      company: 'Acme',
      title: 'SWE',
      startDate: start,
      endDate: null,
      bullets: ['Built X'],
    });
    const service = new ProfileService(prisma);

    const experience = await service.addExperience('user-1', {
      company: 'Acme',
      title: 'SWE',
      startDate: start,
      bullets: ['Built X'],
    });

    expect(experience.startDate).toBe(start.toISOString());
    expect(experience.bullets).toEqual(['Built X']);
  });

  it('rejects invalid DTOs via zod schemas', () => {
    expect(AddExperienceSchema.safeParse({ title: 'x' }).success).toBe(false);
    expect(AddSkillSchema.safeParse({ name: '' }).success).toBe(false);
    expect(UpdateProfileSchema.safeParse({ headline: 123 }).success).toBe(false);
  });
});
