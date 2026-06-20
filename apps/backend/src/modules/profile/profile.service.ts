import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  AddCertificationDto,
  AddEducationDto,
  AddExperienceDto,
  AddSkillDto,
  CertificationDto,
  EducationDto,
  ExperienceDto,
  ProfileDto,
  SkillDto,
  UpdateProfileDto,
} from '@applypilot/shared-types';
import type {
  Profile,
  ProfileCertification,
  ProfileEducation,
  ProfileExperience,
  ProfileSkill,
} from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string): Promise<ProfileDto> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        skills: { orderBy: { createdAt: 'asc' } },
        experiences: { orderBy: { startDate: 'asc' } },
        educations: { orderBy: { createdAt: 'asc' } },
        certifications: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!profile) return emptyProfile();
    return toProfileDto(profile);
  }

  /** PUT is an upsert: creates the profile on first call, updates thereafter. */
  async upsertProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileDto> {
    const data = scalarData(dto);
    await this.prisma.profile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return this.getProfile(userId);
  }

  async addSkill(userId: string, dto: AddSkillDto): Promise<SkillDto> {
    const profileId = await this.ensureProfile(userId);
    const skill = await this.prisma.profileSkill.create({
      data: { profileId, name: dto.name, level: dto.level ?? null, category: dto.category ?? null },
    });
    return toSkillDto(skill);
  }

  async addExperience(userId: string, dto: AddExperienceDto): Promise<ExperienceDto> {
    const profileId = await this.ensureProfile(userId);
    const experience = await this.prisma.profileExperience.create({
      data: {
        profileId,
        company: dto.company,
        title: dto.title,
        startDate: dto.startDate,
        endDate: dto.endDate ?? null,
        bullets: dto.bullets,
      },
    });
    return toExperienceDto(experience);
  }

  async addEducation(userId: string, dto: AddEducationDto): Promise<EducationDto> {
    const profileId = await this.ensureProfile(userId);
    const education = await this.prisma.profileEducation.create({
      data: {
        profileId,
        institution: dto.institution,
        degree: dto.degree ?? null,
        field: dto.field ?? null,
        startDate: dto.startDate ?? null,
        endDate: dto.endDate ?? null,
      },
    });
    return toEducationDto(education);
  }

  async addCertification(userId: string, dto: AddCertificationDto): Promise<CertificationDto> {
    const profileId = await this.ensureProfile(userId);
    const certification = await this.prisma.profileCertification.create({
      data: {
        profileId,
        name: dto.name,
        issuer: dto.issuer ?? null,
        issuedAt: dto.issuedAt ?? null,
      },
    });
    return toCertificationDto(certification);
  }

  // Profile children are user-owned editable records: deleting them is a hard
  // delete. Ownership is enforced via the parent profile's userId, and deleting a
  // skill/experience never touches already-generated document version snapshots.
  async removeSkill(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.profileSkill.deleteMany({
      where: { id, profile: { userId } },
    });
    if (count === 0) throw new NotFoundException('Skill not found');
  }

  async removeExperience(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.profileExperience.deleteMany({
      where: { id, profile: { userId } },
    });
    if (count === 0) throw new NotFoundException('Experience not found');
  }

  async removeEducation(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.profileEducation.deleteMany({
      where: { id, profile: { userId } },
    });
    if (count === 0) throw new NotFoundException('Education not found');
  }

  async removeCertification(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.profileCertification.deleteMany({
      where: { id, profile: { userId } },
    });
    if (count === 0) throw new NotFoundException('Certification not found');
  }

  /** Returns the user's profile id, creating an empty profile if needed. */
  private async ensureProfile(userId: string): Promise<string> {
    const profile = await this.prisma.profile.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });
    return profile.id;
  }
}

function scalarData(dto: UpdateProfileDto): {
  headline?: string;
  summary?: string;
  location?: string;
  links?: Record<string, string>;
} {
  const data: {
    headline?: string;
    summary?: string;
    location?: string;
    links?: Record<string, string>;
  } = {};
  if (dto.headline !== undefined) data.headline = dto.headline;
  if (dto.summary !== undefined) data.summary = dto.summary;
  if (dto.location !== undefined) data.location = dto.location;
  if (dto.links !== undefined) data.links = dto.links;
  return data;
}

function emptyProfile(): ProfileDto {
  return {
    headline: null,
    summary: null,
    location: null,
    links: null,
    skills: [],
    experiences: [],
    educations: [],
    certifications: [],
  };
}

type ProfileWithFacts = Profile & {
  skills: ProfileSkill[];
  experiences: ProfileExperience[];
  educations: ProfileEducation[];
  certifications: ProfileCertification[];
};

function toProfileDto(profile: ProfileWithFacts): ProfileDto {
  return {
    headline: profile.headline,
    summary: profile.summary,
    location: profile.location,
    links: (profile.links as Record<string, string> | null) ?? null,
    skills: profile.skills.map(toSkillDto),
    experiences: profile.experiences.map(toExperienceDto),
    educations: profile.educations.map(toEducationDto),
    certifications: profile.certifications.map(toCertificationDto),
  };
}

function toSkillDto(skill: ProfileSkill): SkillDto {
  return { id: skill.id, name: skill.name, level: skill.level, category: skill.category };
}

function toExperienceDto(experience: ProfileExperience): ExperienceDto {
  return {
    id: experience.id,
    company: experience.company,
    title: experience.title,
    startDate: experience.startDate.toISOString(),
    endDate: experience.endDate ? experience.endDate.toISOString() : null,
    bullets: experience.bullets,
  };
}

function toEducationDto(education: ProfileEducation): EducationDto {
  return {
    id: education.id,
    institution: education.institution,
    degree: education.degree,
    field: education.field,
    startDate: education.startDate ? education.startDate.toISOString() : null,
    endDate: education.endDate ? education.endDate.toISOString() : null,
  };
}

function toCertificationDto(certification: ProfileCertification): CertificationDto {
  return {
    id: certification.id,
    name: certification.name,
    issuer: certification.issuer,
    issuedAt: certification.issuedAt ? certification.issuedAt.toISOString() : null,
  };
}
