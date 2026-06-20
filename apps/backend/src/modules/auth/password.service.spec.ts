import { PasswordService } from './password.service';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes a password (not plaintext) and verifies it', async () => {
    const hash = await service.hash('super-secret-1234');
    expect(hash).not.toBe('super-secret-1234');
    expect(await service.verify(hash, 'super-secret-1234')).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await service.hash('super-secret-1234');
    expect(await service.verify(hash, 'wrong-password')).toBe(false);
  });

  it('returns false (does not throw) for a malformed hash', async () => {
    expect(await service.verify('not-a-hash', 'whatever')).toBe(false);
  });
});
