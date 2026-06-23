import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ProfileDto } from '@applypilot/shared-types';
import { App } from '../App';
import { type ApiClient, ApiClientError, createMemoryTokenStore } from '../lib/api-client';
import { AuthProvider } from '../lib/auth';
import { EMPTY_PROFILE, FAKE_AUTH_RESPONSE, makeFakeApi } from '../test/fake-api';

const emptyProfile = EMPTY_PROFILE;

/** Render the app already authenticated, at the given path. */
function renderAuthed(path: string, api: ApiClient) {
  const store = createMemoryTokenStore();
  store.setSession(FAKE_AUTH_RESPONSE.tokens);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider api={api} tokenStore={store}>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('ProfilePage', () => {
  it('redirects unauthenticated users away from /app/profile', async () => {
    render(
      <MemoryRouter initialEntries={['/app/profile']}>
        <AuthProvider api={makeFakeApi()} tokenStore={createMemoryTokenStore()}>
          <App />
        </AuthProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
  });

  it('marks the Profile nav link active on /app/profile', async () => {
    renderAuthed('/app/profile', makeFakeApi());
    const link = await screen.findByRole('link', { name: 'Profile' });
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it('loads and shows the current profile', async () => {
    const profile: ProfileDto = {
      ...emptyProfile,
      headline: 'Senior Engineer',
      skills: [{ id: 's1', name: 'TypeScript', level: 'expert', category: null }],
    };
    renderAuthed('/app/profile', makeFakeApi({ getProfile: vi.fn().mockResolvedValue(profile) }));
    expect(await screen.findByLabelText('Headline')).toHaveValue('Senior Engineer');
    expect(screen.getByText(/TypeScript/)).toBeInTheDocument();
  });

  it('shows empty states when there is no profile data', async () => {
    renderAuthed('/app/profile', makeFakeApi());
    expect(await screen.findByText('No skills yet.')).toBeInTheDocument();
    expect(screen.getByText('No experience yet.')).toBeInTheDocument();
    expect(screen.getByText('No education yet.')).toBeInTheDocument();
    expect(screen.getByText('No certifications yet.')).toBeInTheDocument();
  });

  it('saves the basic profile via updateProfile and shows success', async () => {
    const api = makeFakeApi();
    renderAuthed('/app/profile', api);
    const headline = await screen.findByLabelText('Headline');
    fireEvent.change(headline, { target: { value: 'Backend Engineer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument();
    expect(api.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ headline: 'Backend Engineer' }),
    );
  });

  it('shows an ApiError when saving fails', async () => {
    const api = makeFakeApi({
      updateProfile: vi.fn().mockRejectedValue(new ApiClientError(500, 'BOOM', 'save failed')),
    });
    renderAuthed('/app/profile', api);
    fireEvent.change(await screen.findByLabelText('Headline'), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByText('save failed')).toBeInTheDocument();
  });

  it('disables the save button while the request is in flight', async () => {
    let resolve: (value: ProfileDto) => void = () => {};
    const api = makeFakeApi({
      updateProfile: vi
        .fn()
        .mockImplementation(() => new Promise<ProfileDto>((r) => (resolve = r))),
    });
    renderAuthed('/app/profile', api);
    fireEvent.change(await screen.findByLabelText('Headline'), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));

    const saving = await screen.findByRole('button', { name: 'Saving…' });
    expect(saving).toBeDisabled();
    resolve(emptyProfile);
  });

  it('adds a skill and refreshes the profile', async () => {
    const api = makeFakeApi();
    renderAuthed('/app/profile', api);
    fireEvent.change(await screen.findByLabelText('Skill name'), { target: { value: 'Go' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add skill' }));

    await waitFor(() => expect(api.addProfileSkill).toHaveBeenCalledWith({ name: 'Go' }));
    // initial load + refresh after add
    await waitFor(() => expect(api.getProfile).toHaveBeenCalledTimes(2));
  });

  it('adds an experience entry', async () => {
    const api = makeFakeApi();
    renderAuthed('/app/profile', api);
    await screen.findByLabelText('Company');
    const region = within(screen.getByRole('region', { name: 'Experience' }));
    fireEvent.change(region.getByLabelText('Company'), { target: { value: 'Acme' } });
    fireEvent.change(region.getByLabelText('Title'), { target: { value: 'Engineer' } });
    fireEvent.change(region.getByLabelText('Start date'), { target: { value: '2020-01-01' } });
    fireEvent.click(region.getByRole('button', { name: 'Add experience' }));
    await waitFor(() => expect(api.addProfileExperience).toHaveBeenCalled());
  });

  it('adds an education entry', async () => {
    const api = makeFakeApi();
    renderAuthed('/app/profile', api);
    fireEvent.change(await screen.findByLabelText('Institution'), { target: { value: 'MIT' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add education' }));
    await waitFor(() => expect(api.addProfileEducation).toHaveBeenCalled());
  });

  it('adds a certification entry', async () => {
    const api = makeFakeApi();
    renderAuthed('/app/profile', api);
    fireEvent.change(await screen.findByLabelText('Certification name'), {
      target: { value: 'AWS' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add certification' }));
    await waitFor(() => expect(api.addProfileCertification).toHaveBeenCalled());
  });

  it('deletes a skill only after confirming in the dialog', async () => {
    const profile: ProfileDto = {
      ...emptyProfile,
      skills: [{ id: 's1', name: 'TypeScript', level: null, category: null }],
    };
    const api = makeFakeApi({ getProfile: vi.fn().mockResolvedValue(profile) });
    renderAuthed('/app/profile', api);

    fireEvent.click(await screen.findByRole('button', { name: 'Delete: TypeScript' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.deleteProfileSkill).toHaveBeenCalledWith('s1'));
  });
});
