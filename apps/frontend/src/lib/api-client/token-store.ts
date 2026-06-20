import type { AuthTokensDto } from '@applypilot/shared-types';

/**
 * Single place that owns the access/refresh tokens. The API client reads from it
 * to attach the Authorization header; the auth context writes to it on login and
 * clears it on logout. No component touches token storage directly.
 */
export interface TokenStore {
  getAccessToken(): string | null;
  getRefreshToken(): string | null;
  setSession(tokens: AuthTokensDto): void;
  clear(): void;
}

const ACCESS_KEY = 'applypilot.accessToken';
const REFRESH_KEY = 'applypilot.refreshToken';

/** Browser localStorage-backed store (MVP). Survives reloads on a single device. */
export function createLocalTokenStore(): TokenStore {
  return {
    getAccessToken: () => localStorage.getItem(ACCESS_KEY),
    getRefreshToken: () => localStorage.getItem(REFRESH_KEY),
    setSession: (tokens) => {
      localStorage.setItem(ACCESS_KEY, tokens.accessToken);
      localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
    },
    clear: () => {
      localStorage.removeItem(ACCESS_KEY);
      localStorage.removeItem(REFRESH_KEY);
    },
  };
}

/** In-memory store for tests (no persistence). */
export function createMemoryTokenStore(): TokenStore {
  let access: string | null = null;
  let refresh: string | null = null;
  return {
    getAccessToken: () => access,
    getRefreshToken: () => refresh,
    setSession: (tokens) => {
      access = tokens.accessToken;
      refresh = tokens.refreshToken;
    },
    clear: () => {
      access = null;
      refresh = null;
    },
  };
}
