import { useCallback, useEffect, useState } from 'react';
import type { ResumeDto } from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { ErrorBanner, LoadingBlock, WorkspaceHeader } from '../components/ui';
import { ResumeList } from '../features/resumes/ResumeList';
import { ResumeUploadForm } from '../features/resumes/ResumeUploadForm';

type State =
  | { status: 'loading' }
  | { status: 'ready'; resumes: ResumeDto[] }
  | { status: 'error'; message: string };

export function ResumesPage({ pollIntervalMs }: { pollIntervalMs?: number }) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const resumes = await api.listResumes();
      setState({ status: 'ready', resumes });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : 'Failed to load resumes',
      });
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby="resumes-heading">
      <WorkspaceHeader
        id="resumes-heading"
        title={t('nav.resumes')}
        subtitle={t('resumes.subtitle')}
      />
      <ResumeUploadForm onUploaded={load} />
      {state.status === 'loading' && <LoadingBlock label={t('overview.loading')} />}
      {state.status === 'error' && <ErrorBanner message={state.message} />}
      {state.status === 'ready' && (
        <ResumeList resumes={state.resumes} onChange={load} pollIntervalMs={pollIntervalMs} />
      )}
    </section>
  );
}
