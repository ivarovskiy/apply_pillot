import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type CreateUserClaimDto,
  type UserClaimDto,
  isClaimConsistent,
} from '@applypilot/shared-types';
import type { ClaimProvenance, ClaimSource, UserClaim } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';

const MANUAL_PROVENANCES: ClaimProvenance[] = ['USER_PROVIDED', 'USER_PROVIDED_UNVERIFIED'];

@Injectable()
export class UserClaimsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateUserClaimDto): Promise<UserClaimDto> {
    // Defence in depth: only the two user-owned provenances are creatable here.
    if (!MANUAL_PROVENANCES.includes(dto.provenance)) {
      throw new BadRequestException({
        code: 'CLAIM_PROVENANCE_NOT_ALLOWED',
        message: 'Only USER_PROVIDED or USER_PROVIDED_UNVERIFIED claims can be created manually',
      });
    }

    // Referenced vacancy must be a vacancy this user is a member of.
    if (dto.vacancyId) {
      const membership = await this.prisma.userVacancy.findUnique({
        where: { userId_vacancyId: { userId, vacancyId: dto.vacancyId } },
      });
      if (!membership) throw new NotFoundException('Vacancy not found');
    }

    // Referenced match must belong to this user.
    if (dto.matchResultId) {
      const match = await this.prisma.matchResult.findFirst({
        where: { id: dto.matchResultId, userId },
      });
      if (!match) throw new NotFoundException('Match not found');
    }

    // Manual claims are always the user's own input, never AI-generated, never evidence-backed.
    const source: ClaimSource = 'USER_INPUT';
    const candidate = {
      id: 'pending',
      provenance: dto.provenance,
      source,
      text: dto.text,
      requirementId: dto.requirementId ?? null,
      evidenceFactIds: [] as string[],
    };
    if (!isClaimConsistent(candidate)) {
      throw new UnprocessableEntityException({
        code: 'CLAIM_INCONSISTENT',
        message: 'Claim provenance is not consistent with a manual user input',
      });
    }

    const claim = await this.prisma.userClaim.create({
      data: {
        userId,
        text: dto.text,
        provenance: dto.provenance,
        source,
        evidenceFactIds: [],
        requirementId: dto.requirementId ?? null,
        vacancyId: dto.vacancyId ?? null,
        matchResultId: dto.matchResultId ?? null,
      },
    });
    return toUserClaimDto(claim);
  }

  async list(userId: string): Promise<UserClaimDto[]> {
    const claims = await this.prisma.userClaim.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return claims.map(toUserClaimDto);
  }

  async get(userId: string, id: string): Promise<UserClaimDto> {
    const claim = await this.requireOwned(userId, id);
    return toUserClaimDto(claim);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.requireOwned(userId, id);
    await this.prisma.userClaim.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private async requireOwned(userId: string, id: string): Promise<UserClaim> {
    const claim = await this.prisma.userClaim.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!claim) throw new NotFoundException('Claim not found');
    return claim;
  }
}

function toUserClaimDto(claim: UserClaim): UserClaimDto {
  return {
    id: claim.id,
    text: claim.text,
    provenance: claim.provenance,
    source: claim.source,
    evidenceFactIds: claim.evidenceFactIds,
    requirementId: claim.requirementId,
    vacancyId: claim.vacancyId,
    matchResultId: claim.matchResultId,
    createdAt: claim.createdAt.toISOString(),
  };
}
