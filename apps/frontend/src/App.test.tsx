import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { type ApiClient, type TokenStore, createMemoryTokenStore } from './lib/api-client';
import { AuthProvider } from './lib/auth';
import { I18nProvider } from './lib/i18n/I18nProvider';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from './test/fake-api';

// Render through the real I18nProvider so the flow runs in the app's actual
// default language (Ukrainian). Assertions use Ukrainian copy or language-
// agnostic test ids, never English UI strings.
function renderApp(path: string, api: ApiClient, store: TokenStore) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <AuthProvider api={api} tokenStore={store}>
          <App />
        </AuthProvider>
      </I18nProvider>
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

describe('App auth flow (default Ukrainian UI)', () => {
  it('redirects an unauthenticated visit to /app to the login page', async () => {
    renderApp('/app', makeFakeApi(), createMemoryTokenStore());
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Увійти' })).toBeInTheDocument();
  });

  it('shows validation errors when the login form is submitted empty', async () => {
    renderApp('/login', makeFakeApi(), createMemoryTokenStore());
    await screen.findByTestId('login-form');
    fireEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    // The validation message originates from the shared Zod schema.
    expect(await screen.findByText(/invalid email/i)).toBeInTheDocument();
  });

  it('logs in and lands on /app showing the current user email', async () => {
    const api = makeFakeApi();
    renderApp('/login', api, createMemoryTokenStore());
    await screen.findByTestId('login-form');

    fireEvent.change(screen.getByLabelText('Електронна пошта'), {
      target: { value: 'user@test.local' },
    });
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'super-secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByTestId('current-user-email')).toHaveTextContent('user@test.local');
    expect(api.login).toHaveBeenCalledWith({
      email: 'user@test.local',
      password: 'super-secret-1',
    });
  });

  it('registers and lands on /app', async () => {
    const api = makeFakeApi();
    renderApp('/register', api, createMemoryTokenStore());
    await screen.findByTestId('register-form');

    fireEvent.change(screen.getByLabelText('Електронна пошта'), {
      target: { value: 'new@test.local' },
    });
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'super-secret-12' } });
    fireEvent.click(screen.getByRole('button', { name: 'Створити акаунт' }));

    expect(await screen.findByTestId('current-user-email')).toBeInTheDocument();
    expect(api.register).toHaveBeenCalled();
  });

  it('logs out an authenticated user and returns to /login', async () => {
    const store = createMemoryTokenStore();
    store.setSession(FAKE_AUTH_RESPONSE.tokens);
    const api = makeFakeApi();
    renderApp('/app', api, store);

    expect(await screen.findByTestId('current-user-email')).toHaveTextContent('user@test.local');
    fireEvent.click(screen.getByRole('button', { name: 'Вийти' }));

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    await waitFor(() => expect(api.logout).toHaveBeenCalled());
    expect(store.getAccessToken()).toBeNull();
  });
});
