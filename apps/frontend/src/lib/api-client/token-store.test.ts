import { afterEach, describe, expect, it } from 'vitest';
import { createLocalTokenStore, createMemoryTokenStore } from './token-store';

const tokens = {
  accessToken: 'access-1',
  accessExpiresAt: '2026-01-01T00:00:00.000Z',
  refreshToken: 'refresh-1',
  refreshExpiresAt: '2026-02-01T00:00:00.000Z',
};

afterEach(() => localStorage.clear());

describe('createLocalTokenStore', () => {
  it('saves and reads the session, then clears it', () => {
    const store = createLocalTokenStore();
    expect(store.getAccessToken()).toBeNull();

    store.setSession(tokens);
    expect(store.getAccessToken()).toBe('access-1');
    expect(store.getRefreshToken()).toBe('refresh-1');

    store.clear();
    expect(store.getAccessToken()).toBeNull();
    expect(store.getRefreshToken()).toBeNull();
  });
});

describe('createMemoryTokenStore', () => {
  it('saves and clears without touching localStorage', () => {
    const store = createMemoryTokenStore();
    store.setSession(tokens);
    expect(store.getAccessToken()).toBe('access-1');
    store.clear();
    expect(store.getAccessToken()).toBeNull();
  });
});
