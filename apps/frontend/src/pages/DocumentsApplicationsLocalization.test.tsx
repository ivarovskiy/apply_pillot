import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { type ApiClient, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { I18nProvider } from '../lib/i18n/I18nProvider';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { DocumentsPage } from './DocumentsPage';
import { ApplicationsPage } from './ApplicationsPage';

// Verifies the migrated Documents + Applications workspaces render Ukrainian (the
// app default) with no leaked English labels/headings.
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

describe('Documents localization — Ukrainian default', () => {
  it('shows Ukrainian headings/buttons and no English copy', async () => {
    renderAuthed(<DocumentsPage />);
    expect(await screen.findByRole('heading', { name: 'Документи' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Згенерувати документ' })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Generate document' })).toBeNull();
    expect(screen.queryByText('No documents generated yet.')).toBeNull();
  });
});

describe('Applications localization — Ukrainian default', () => {
  it('shows Ukrainian headings/buttons and no English copy', async () => {
    renderAuthed(<ApplicationsPage />);
    // The create-form heading is a unique Ukrainian heading (the page/list titles
    // both read "Заявки", so assert the more specific one).
    expect(await screen.findByRole('heading', { name: 'Створити заявку' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Створити заявку' })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Create application' })).toBeNull();
    expect(screen.queryByText('No applications tracked yet.')).toBeNull();
  });
});
