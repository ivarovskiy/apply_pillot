import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppConfigService } from '../../shared/config/config.service';

export interface AccessToken {
  token: string;
  expiresAt: Date;
}

@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: AppConfigService,
  ) {}

  async signAccessToken(userId: string): Promise<AccessToken> {
    const ttl = this.config.jwtAccessTtl;
    const token = await this.jwt.signAsync(
      { sub: userId },
      { secret: this.config.jwtAccessSecret, expiresIn: ttl },
    );
    return { token, expiresAt: new Date(Date.now() + ttl * 1000) };
  }

  async verifyAccessToken(token: string): Promise<{ sub: string }> {
    const payload = await this.jwt.verifyAsync<{ sub: string }>(token, {
      secret: this.config.jwtAccessSecret,
    });
    return { sub: payload.sub };
  }
}
