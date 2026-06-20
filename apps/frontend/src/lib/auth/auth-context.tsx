import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { LoginDto, RegisterDto } from '@applypilot/shared-types';
import {
  type ApiClient,
  type TokenStore,
  createApiClient,
  createLocalTokenStore,
} from '../api-client';
import { API_BASE_URL } from '../config';

export interface CurrentUser {
  id: string;
  email: string;
}

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: CurrentUser | null;
  /** The authenticated API client (shares the TokenStore + refresh-on-401 logic). */
  api: ApiClient;
  login(dto: LoginDto): Promise<void>;
  register(dto: RegisterDto): Promise<void>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  /** Injectable for tests; defaults to the real client + localStorage store. */
  api?: ApiClient;
  tokenStore?: TokenStore;
}

export function AuthProvider({ children, api, tokenStore }: AuthProviderProps) {
  const store = useMemo(() => tokenStore ?? createLocalTokenStore(), [tokenStore]);
  const client = useMemo(() => api ?? createApiClient(API_BASE_URL, store), [api, store]);

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<CurrentUser | null>(null);

  // Resume an existing session on first load (validate the stored token via /auth/me).
  useEffect(() => {
    let active = true;
    if (!store.getAccessToken()) {
      setStatus('unauthenticated');
      return;
    }
    client
      .me()
      .then((me) => {
        if (!active) return;
        setUser({ id: me.id, email: me.email });
        setStatus('authenticated');
      })
      .catch(() => {
        if (!active) return;
        store.clear();
        setUser(null);
        setStatus('unauthenticated');
      });
    return () => {
      active = false;
    };
  }, [client, store]);

  const login = useCallback(
    async (dto: LoginDto) => {
      const res = await client.login(dto);
      store.setSession(res.tokens);
      setUser(res.user);
      setStatus('authenticated');
    },
    [client, store],
  );

  const register = useCallback(
    async (dto: RegisterDto) => {
      const res = await client.register(dto);
      store.setSession(res.tokens);
      setUser(res.user);
      setStatus('authenticated');
    },
    [client, store],
  );

  const logout = useCallback(async () => {
    await client.logout();
    store.clear();
    setUser(null);
    setStatus('unauthenticated');
  }, [client, store]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, api: client, login, register, logout }),
    [status, user, client, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
