import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { type ApiClient, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { I18nProvider } from '../lib/i18n/I18nProvider';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { VacanciesPage } from './VacanciesPage';
import { MatchesPage } from './MatchesPage';

// Verifies the migrated Vacancies + Matches workspaces render Ukrainian (the app
// default) with no leaked English labels/headings.
function renderAuthed(node: React.ReactNode, api: ApiClient = makeFakeApi()) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter>
      <I18nProvider>
        <AuthProvider api={api} tokenStore={store}>
          {node}
        </AuthProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}

afterEach(() => localStorage.clear());

describe('Vacancies localization — Ukrainian default', () => {
  it('shows Ukrainian headings/labels and no English copy', async () => {
    renderAuthed(<VacanciesPage />, makeFakeApi({ listVacancies: () => Promise.resolve([]) }));
    expect(await screen.findByRole('heading', { name: 'Вакансії' })).toBeInTheDocument();
    expect(screen.getByLabelText('Текст вакансії')).toBeInTheDocument();

    expect(screen.queryByLabelText('Vacancy text')).toBeNull();
    expect(screen.queryByText('No vacancies imported yet.')).toBeNull();
  });
});

describe('Matches localization — Ukrainian default', () => {
  it('shows Ukrainian headings/buttons and no English copy', async () => {
    renderAuthed(<MatchesPage />);
    expect(await screen.findByRole('heading', { name: 'Зіставлення' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Налаштування зіставлення' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Зіставити' })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Analyze match' })).toBeNull();
    expect(screen.queryByText('Match setup')).toBeNull();
  });
});
