import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { AppConfigService } from '../../shared/config/config.service';

const config = {
  jwtRefreshTtl: 3600,
  jwtRefreshSecret: 'unit-test-refresh-secret-0123456789',
} as unknown as AppConfigService;

const tokens = {
  signAccessToken: jest
    .fn()
    .mockResolvedValue({ token: 'access-token', expiresAt: new Date(Date.now() + 900_000) }),
} as unknown as TokenService;

const noUsers = {} as unknown as UsersService;
const noPasswords = {} as unknown as PasswordService;

describe('AuthService', () => {
  it('rejects login for an unknown user (with timing equalization)', async () => {
    const users = { findByEmail: jest.fn().mockResolvedValue(null) } as unknown as UsersService;
    const passwords = { hash: jest.fn().mockResolvedValue('h') } as unknown as PasswordService;
    const service = new AuthService(
      {} as unknown as PrismaService,
      users,
      passwords,
      tokens,
      config,
    );

    await expect(service.login('ghost@test.local', 'pw')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect((passwords as unknown as { hash: jest.Mock }).hash).toHaveBeenCalled();
  });

  it('rejects login for a wrong password', async () => {
    const users = {
      findByEmail: jest.fn().mockResolvedValue({
        id: 'u1',
        email: 'x@test.local',
        passwordHash: 'h',
        createdAt: new Date(),
      }),
    } as unknown as UsersService;
    const passwords = { verify: jest.fn().mockResolvedValue(false) } as unknown as PasswordService;
    const service = new AuthService(
      {} as unknown as PrismaService,
      users,
      passwords,
      tokens,
      config,
    );

    await expect(service.login('x@test.local', 'bad')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rotates the refresh token and revokes the old one', async () => {
    const existing = {
      id: 'r1',
      userId: 'u1',
      familyId: 'f1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 100_000),
    };
    const txCreate = jest.fn().mockResolvedValue({ id: 'r2' });
    const txUpdate = jest.fn().mockResolvedValue({});
    const prisma = {
      refreshToken: { findUnique: jest.fn().mockResolvedValue(existing) },
      $transaction: jest
        .fn()
        .mockImplementation((cb: (tx: unknown) => unknown) =>
          cb({ refreshToken: { create: txCreate, update: txUpdate } }),
        ),
    } as unknown as PrismaService;
    const service = new AuthService(prisma, noUsers, noPasswords, tokens, config);

    const result = await service.refresh('presented-token');

    expect(result.accessToken).toBe('access-token');
    expect(typeof result.refreshToken).toBe('string');
    expect(txCreate).toHaveBeenCalled();
    expect(txUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'r1' },
        data: expect.objectContaining({ replacedByTokenId: 'r2' }),
      }),
    );
  });

  it('treats reuse of a revoked token as compromise and revokes the family', async () => {
    const existing = {
      id: 'r1',
      userId: 'u1',
      familyId: 'f1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 100_000),
    };
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const prisma = {
      refreshToken: { findUnique: jest.fn().mockResolvedValue(existing), updateMany },
    } as unknown as PrismaService;
    const service = new AuthService(prisma, noUsers, noPasswords, tokens, config);

    await expect(service.refresh('reused-token')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { familyId: 'f1', revokedAt: null } }),
    );
  });
});
