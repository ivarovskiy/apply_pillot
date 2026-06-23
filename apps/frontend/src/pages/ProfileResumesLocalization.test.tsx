import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { type ApiClient, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { I18nProvider } from '../lib/i18n/I18nProvider';
import { FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';
import { ProfilePage } from './ProfilePage';
import { ResumesPage } from './ResumesPage';

// Verifies the migrated Profile + Resumes workspaces render Ukrainian (the app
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

describe('Profile localization — Ukrainian default', () => {
  it('shows Ukrainian headings/labels and no English copy', async () => {
    renderAuthed(<ProfilePage />);
    expect(await screen.findByRole('heading', { name: 'Профіль' })).toBeInTheDocument();
    expect(screen.getByLabelText('Професійний заголовок')).toBeInTheDocument();
    expect(screen.getByLabelText('Назва навички')).toBeInTheDocument();

    expect(screen.queryByLabelText('Headline')).toBeNull();
    expect(screen.queryByLabelText('Skill name')).toBeNull();
    expect(screen.queryByText('No skills yet.')).toBeNull();
  });
});

describe('Resumes localization — Ukrainian default', () => {
  it('shows Ukrainian headings/labels and no English copy', async () => {
    renderAuthed(<ResumesPage />, makeFakeApi({ listResumes: () => Promise.resolve([]) }));
    expect(await screen.findByRole('heading', { name: 'Резюме' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Завантажити резюме' })).toBeInTheDocument();
    expect(screen.getByLabelText('Файл резюме (PDF або DOCX)')).toBeInTheDocument();

    expect(screen.queryByLabelText('Resume file (PDF or DOCX)')).toBeNull();
    expect(screen.queryByText('No resumes uploaded yet.')).toBeNull();
  });
});
