import { useCallback, useEffect, useState } from 'react';
import type { ProfileDto } from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { Callout, ErrorState, LoadingState, WorkspaceHeader } from '../components/ui';
import { CertificationsSection } from '../features/profile/CertificationsSection';
import { EducationSection } from '../features/profile/EducationSection';
import { ExperienceSection } from '../features/profile/ExperienceSection';
import { ProfileBasicForm } from '../features/profile/ProfileBasicForm';
import { SkillsSection } from '../features/profile/SkillsSection';

type State =
  | { status: 'loading' }
  | { status: 'ready'; profile: ProfileDto }
  | { status: 'error'; message: string };

export function ProfilePage() {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const profile = await api.getProfile();
      setState({ status: 'ready', profile });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : t('error.loadFailed'),
      });
    }
  }, [api, t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') return <LoadingState lines={5} label={t('overview.loading')} />;
  if (state.status === 'error')
    return <ErrorState message={state.message} onRetry={() => void load()} />;

  const { profile } = state;
  const complete = Boolean(
    profile.headline ||
    profile.summary ||
    profile.location ||
    profile.skills.length ||
    profile.experiences.length,
  );
  return (
    <section aria-labelledby="profile-heading">
      <WorkspaceHeader
        id="profile-heading"
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
      />
      <Callout tone={complete ? 'ok' : 'info'} title={t('profile.completeness.title')}>
        <p style={{ margin: 0 }}>
          {complete ? t('profile.completeness.complete') : t('profile.completeness.missing')}
        </p>
      </Callout>
      <ProfileBasicForm
        profile={profile}
        onSaved={(updated) => setState({ status: 'ready', profile: updated })}
      />
      <SkillsSection skills={profile.skills} onAdded={load} />
      <ExperienceSection experiences={profile.experiences} onAdded={load} />
      <EducationSection educations={profile.educations} onAdded={load} />
      <CertificationsSection certifications={profile.certifications} onAdded={load} />
    </section>
  );
}
