import { Injectable } from '@nestjs/common';
import { hash, verify } from 'argon2';

/** Password hashing behind a small port so the algorithm can be swapped. */
@Injectable()
export class PasswordService {
  hash(plain: string): Promise<string> {
    return hash(plain);
  }

  async verify(passwordHash: string, plain: string): Promise<boolean> {
    try {
      return await verify(passwordHash, plain);
    } catch {
      return false;
    }
  }
}
