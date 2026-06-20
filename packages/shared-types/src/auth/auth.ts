import { z } from 'zod';

// ── request schemas (single source of truth; types are inferred) ──
export const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(200),
});
export type RegisterDto = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginDto = z.infer<typeof LoginSchema>;

export const RefreshSchema = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshDto = z.infer<typeof RefreshSchema>;

// ── response shapes ──
export interface AuthTokensDto {
  accessToken: string;
  accessExpiresAt: string;
  refreshToken: string;
  refreshExpiresAt: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
}

export interface AuthResponseDto {
  user: AuthUserDto;
  tokens: AuthTokensDto;
}

export interface MeDto {
  id: string;
  email: string;
  createdAt: string;
}
