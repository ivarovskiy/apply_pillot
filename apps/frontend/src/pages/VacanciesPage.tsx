import { useCallback, useEffect, useState } from 'react';
import type { VacancyDto } from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { Callout, ErrorState, LoadingState, WorkspaceHeader } from '../components/ui';
import { VacancyImportForm } from '../features/vacancies/VacancyImportForm';
import { VacancyList } from '../features/vacancies/VacancyList';

type State =
  | { status: 'loading' }
  | { status: 'ready'; vacancies: VacancyDto[] }
  | { status: 'error'; message: string };

export function VacanciesPage({ pollIntervalMs }: { pollIntervalMs?: number }) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const vacancies = await api.listVacancies();
      setState({ status: 'ready', vacancies });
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

  return (
    <section aria-labelledby="vacancies-heading">
      <WorkspaceHeader
        id="vacancies-heading"
        title={t('vacancies.title')}
        subtitle={t('vacancies.subtitle')}
      />
      <Callout tone="info" title={t('vacancies.phaseNote.title')}>
        <p style={{ margin: 0 }}>{t('vacancies.phaseNote.body')}</p>
      </Callout>
      <VacancyImportForm onImported={load} />
      {state.status === 'loading' && <LoadingState lines={3} label={t('overview.loading')} />}
      {state.status === 'error' && (
        <ErrorState message={state.message} onRetry={() => void load()} />
      )}
      {state.status === 'ready' && (
        <VacancyList vacancies={state.vacancies} onChange={load} pollIntervalMs={pollIntervalMs} />
      )}
    </section>
  );
}
