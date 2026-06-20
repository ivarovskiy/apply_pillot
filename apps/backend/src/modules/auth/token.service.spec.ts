import { JwtService } from '@nestjs/jwt';
import { TokenService } from './token.service';
import { AppConfigService } from '../../shared/config/config.service';

const config = {
  jwtAccessSecret: 'unit-test-access-secret-0123456789',
  jwtAccessTtl: 900,
} as unknown as AppConfigService;

describe('TokenService', () => {
  const service = new TokenService(new JwtService(), config);

  it('signs an access token carrying the user id and a future expiry', async () => {
    const { token, expiresAt } = await service.signAccessToken('user-1');
    expect(typeof token).toBe('string');
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());

    const payload = await service.verifyAccessToken(token);
    expect(payload.sub).toBe('user-1');
  });

  it('rejects a tampered/invalid token', async () => {
    await expect(service.verifyAccessToken('not.a.jwt')).rejects.toBeDefined();
  });
});
