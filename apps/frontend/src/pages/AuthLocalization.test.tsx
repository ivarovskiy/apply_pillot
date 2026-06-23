import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { I18nProvider } from '../lib/i18n/I18nProvider';
import { makeFakeApi } from '../test/fake-api';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { OverviewPage } from './OverviewPage';

// Verifies the ACTUAL default-language UI (Ukrainian) has no English leaks on the
// migrated Auth + Overview surfaces, and that English parity still works when the
// locale is explicitly English.
function renderWithLocale(node: React.ReactNode, locale?: 'uk' | 'en') {
  if (locale) localStorage.setItem('applypilot.locale', locale);
  return render(
    <MemoryRouter>
      <I18nProvider>
        <AuthProvider api={makeFakeApi()} tokenStore={createMemoryTokenStore()}>
          {node}
        </AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

afterEach(() => localStorage.clear());

describe('Auth localization — Ukrainian default (no English leaks)', () => {
  it('Login shows Ukrainian labels/headings and no English copy', () => {
    renderWithLocale(<LoginPage />); // default locale = uk
    expect(screen.getByRole('heading', { name: 'Увійти' })).toBeInTheDocument();
    expect(screen.getByLabelText('Електронна пошта')).toBeInTheDocument();
    expect(screen.getByLabelText('Пароль')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Увійти' })).toBeInTheDocument();

    // No leaked English labels/headings in Ukrainian mode.
    expect(screen.queryByText('Email')).toBeNull();
    expect(screen.queryByText('Password')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Log in' })).toBeNull();
  });

  it('Register shows Ukrainian copy and no English copy', () => {
    renderWithLocale(<RegisterPage />);
    expect(screen.getByRole('heading', { name: 'Створити акаунт' })).toBeInTheDocument();
    expect(screen.getByLabelText('Електронна пошта')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Create account' })).toBeNull();
  });
});

describe('Auth localization — English parity (explicit locale)', () => {
  it('Login shows English copy when the locale is English', () => {
    renderWithLocale(<LoginPage />, 'en');
    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
  });
});

describe('Overview localization — Ukrainian default', () => {
  it('shows Ukrainian heading/welcome and no English copy', async () => {
    renderWithLocale(<OverviewPage />); // default locale = uk
    expect(await screen.findByRole('heading', { name: 'Огляд' })).toBeInTheDocument();
    expect(await screen.findByText('Вітаємо в ApplyPilot')).toBeInTheDocument();
    expect(screen.queryByText('Welcome to ApplyPilot')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Overview' })).toBeNull();
  });
});
