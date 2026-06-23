import { useCallback, useEffect, useState } from 'react';
import type {
  ApplicationDetailDto,
  ApplicationDto,
  ApplicationEventDto,
  DocumentDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { ErrorState, LoadingState, WorkspaceHeader } from '../components/ui';
import { ApplicationCreateForm } from '../features/applications/ApplicationCreateForm';
import { ApplicationDetailPanel } from '../features/applications/ApplicationDetailPanel';
import { ApplicationList } from '../features/applications/ApplicationList';

interface Data {
  vacancies: VacancyDto[];
  documents: DocumentDto[];
  applications: ApplicationDto[];
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: Data }
  | { status: 'error'; message: string };

export function ApplicationsPage() {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [detail, setDetail] = useState<ApplicationDetailDto | null>(null);
  const [events, setEvents] = useState<ApplicationEventDto[]>([]);
  const [detailError, setDetailError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [vacancies, documents, applications] = await Promise.all([
        api.listVacancies(),
        api.listDocuments(),
        api.listApplications(),
      ]);
      setState({ status: 'ready', data: { vacancies, documents, applications } });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : t('error.loadFailed'),
      });
    }
  }, [api, t]);

  const refreshApplications = useCallback(async () => {
    const applications = await api.listApplications();
    setState((prev) =>
      prev.status === 'ready' ? { status: 'ready', data: { ...prev.data, applications } } : prev,
    );
  }, [api]);

  const openApplication = useCallback(
    async (id: string) => {
      setDetailError(null);
      try {
        const [d, e] = await Promise.all([api.getApplication(id), api.listApplicationEvents(id)]);
        setDetail(d);
        setEvents(e);
      } catch (error) {
        setDetail(null);
        setDetailError(error instanceof ApiClientError ? error.message : t('error.loadFailed'));
      }
    },
    [api, t],
  );

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') return <LoadingState lines={4} label={t('overview.loading')} />;
  if (state.status === 'error')
    return <ErrorState message={state.message} onRetry={() => void load()} />;

  const { vacancies, documents, applications } = state.data;

  async function onCreated(application: ApplicationDto) {
    await openApplication(application.id);
    await refreshApplications();
  }

  async function onChanged() {
    if (detail) await openApplication(detail.id);
    await refreshApplications();
  }

  return (
    <section aria-labelledby="applications-heading">
      <WorkspaceHeader
        id="applications-heading"
        title={t('nav.applications')}
        subtitle={t('applications.subtitle')}
      />
      <ApplicationCreateForm vacancies={vacancies} documents={documents} onCreated={onCreated} />
      <ApplicationList
        applications={applications}
        vacancies={vacancies}
        onSelect={openApplication}
        onChanged={async () => {
          setDetail(null);
          await refreshApplications();
        }}
      />
      {detailError && <p role="alert">{detailError}</p>}
      {detail && <ApplicationDetailPanel detail={detail} events={events} onChanged={onChanged} />}
    </section>
  );
}
