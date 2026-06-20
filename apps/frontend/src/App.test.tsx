import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { type ApiClient, type TokenStore, createMemoryTokenStore } from './lib/api-client';
import { AuthProvider } from './lib/auth';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from './test/fake-api';

function renderApp(path: string, api: ApiClient, store: TokenStore) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider api={api} tokenStore={store}>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // HealthStatus uses the real client; keep its fetch deterministic.
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', db: 'ok', redis: 'ok', version: '0.0.0' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
});

afterEach(() => vi.restoreAllMocks());

describe('App auth flow', () => {
  it('redirects an unauthenticated visit to /app to the login page', async () => {
    renderApp('/app', makeFakeApi(), createMemoryTokenStore());
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('shows validation errors when the login form is submitted empty', async () => {
    renderApp('/login', makeFakeApi(), createMemoryTokenStore());
    await screen.findByRole('heading', { name: 'Log in' });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText(/invalid email/i)).toBeInTheDocument();
  });

  it('logs in and lands on /app showing the current user email', async () => {
    const api = makeFakeApi();
    renderApp('/login', api, createMemoryTokenStore());
    await screen.findByRole('heading', { name: 'Log in' });

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@test.local' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'super-secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByTestId('current-user-email')).toHaveTextContent('user@test.local');
    expect(api.login).toHaveBeenCalledWith({
      email: 'user@test.local',
      password: 'super-secret-1',
    });
  });

  it('registers and lands on /app', async () => {
    const api = makeFakeApi();
    renderApp('/register', api, createMemoryTokenStore());
    await screen.findByRole('heading', { name: 'Create account' });

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@test.local' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'super-secret-12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Overview')).toBeInTheDocument();
    expect(api.register).toHaveBeenCalled();
  });

  it('logs out an authenticated user and returns to /login', async () => {
    const store = createMemoryTokenStore();
    store.setSession(FAKE_AUTH_RESPONSE.tokens);
    const api = makeFakeApi();
    renderApp('/app', api, store);

    expect(await screen.findByTestId('current-user-email')).toHaveTextContent('user@test.local');
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    await waitFor(() => expect(api.logout).toHaveBeenCalled());
    expect(store.getAccessToken()).toBeNull();
  });
});
