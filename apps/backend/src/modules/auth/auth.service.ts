import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import type { AuthResponseDto, AuthTokensDto, MeDto } from '@applypilot/shared-types';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AppConfigService } from '../../shared/config/config.service';
import { UsersService } from '../users/users.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

interface RefreshValue {
  token: string;
  hash: string;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly config: AppConfigService,
  ) {}

  async register(email: string, password: string): Promise<AuthResponseDto> {
    const existing = await this.users.findByEmail(email);
    if (existing) throw new ConflictException('Email is already registered');

    const passwordHash = await this.passwords.hash(password);
    const user = await this.users.create(email, passwordHash);
    const tokens = await this.issueTokens(user.id, randomUUID());
    return { user: { id: user.id, email: user.email }, tokens };
  }

  async login(email: string, password: string): Promise<AuthResponseDto> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      // Equalize timing with the verify path to avoid user enumeration.
      await this.passwords.hash(password);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await this.passwords.verify(user.passwordHash, password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.issueTokens(user.id, randomUUID());
    return { user: { id: user.id, email: user.email }, tokens };
  }

  async refresh(presentedToken: string): Promise<AuthTokensDto> {
    const tokenHash = this.hashRefreshToken(presentedToken);
    const existing = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (!existing) throw new UnauthorizedException('Invalid refresh token');

    if (existing.revokedAt) {
      // Reuse of an already-rotated token → revoke the whole family.
      await this.prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    if (existing.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const next = this.createRefreshValue();
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: next.hash,
          familyId: existing.familyId,
          expiresAt: next.expiresAt,
        },
      });
      await tx.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date(), replacedByTokenId: created.id },
      });
    });

    const access = await this.tokens.signAccessToken(existing.userId);
    return this.toTokensDto(access, next);
  }

  async logout(presentedToken: string): Promise<void> {
    const tokenHash = this.hashRefreshToken(presentedToken);
    // Idempotent: revokes the current token if it is still active.
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthorizedException();
    return { id: user.id, email: user.email, createdAt: user.createdAt.toISOString() };
  }

  private async issueTokens(userId: string, familyId: string): Promise<AuthTokensDto> {
    const access = await this.tokens.signAccessToken(userId);
    const refresh = this.createRefreshValue();
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash: refresh.hash, familyId, expiresAt: refresh.expiresAt },
    });
    return this.toTokensDto(access, refresh);
  }

  private toTokensDto(access: AccessTokenLike, refresh: RefreshValue): AuthTokensDto {
    return {
      accessToken: access.token,
      accessExpiresAt: access.expiresAt.toISOString(),
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt.toISOString(),
    };
  }

  private createRefreshValue(): RefreshValue {
    const token = randomBytes(32).toString('base64url');
    return {
      token,
      hash: this.hashRefreshToken(token),
      expiresAt: new Date(Date.now() + this.config.jwtRefreshTtl * 1000),
    };
  }

  /** HMAC so stored hashes are useless without the server pepper. */
  private hashRefreshToken(token: string): string {
    return createHmac('sha256', this.config.jwtRefreshSecret).update(token).digest('hex');
  }
}

interface AccessTokenLike {
  token: string;
  expiresAt: Date;
}
