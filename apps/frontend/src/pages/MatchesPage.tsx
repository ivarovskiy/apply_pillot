import { useCallback, useEffect, useState } from 'react';
import type { MatchResultDto, ResumeDto, VacancyDto } from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { ErrorState, LoadingState, WorkspaceHeader } from '../components/ui';
import { MatchHistoryList } from '../features/matches/MatchHistoryList';
import { MatchRecommendations } from '../features/matches/MatchRecommendations';
import { MatchResultPanel } from '../features/matches/MatchResultPanel';
import { MatchSetupForm } from '../features/matches/MatchSetupForm';
import { RequirementCoverage } from '../features/matches/RequirementCoverage';

interface Data {
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  matches: MatchResultDto[];
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: Data }
  | { status: 'error'; message: string };

export function MatchesPage({ pollIntervalMs }: { pollIntervalMs?: number }) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [current, setCurrent] = useState<MatchResultDto | null>(null);

  const load = useCallback(async () => {
    try {
      const [resumes, vacancies, matches] = await Promise.all([
        api.listResumes(),
        api.listVacancies(),
        api.listMatches(),
      ]);
      setState({ status: 'ready', data: { resumes, vacancies, matches } });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : t('error.loadFailed'),
      });
    }
  }, [api, t]);

  const refreshMatches = useCallback(async () => {
    const matches = await api.listMatches();
    setState((prev) =>
      prev.status === 'ready' ? { status: 'ready', data: { ...prev.data, matches } } : prev,
    );
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === 'loading') return <LoadingState lines={4} label={t('overview.loading')} />;
  if (state.status === 'error')
    return <ErrorState message={state.message} onRetry={() => void load()} />;

  const { resumes, vacancies, matches } = state.data;

  async function onAnalyzed(match: MatchResultDto) {
    setCurrent(match);
    await refreshMatches();
  }

  async function onSelect(id: string) {
    setCurrent(await api.getMatch(id));
  }

  return (
    <section aria-labelledby="matches-heading">
      <WorkspaceHeader
        id="matches-heading"
        title={t('nav.matches')}
        subtitle={t('matches.subtitle')}
      />
      <MatchSetupForm
        resumes={resumes}
        vacancies={vacancies}
        onAnalyzed={onAnalyzed}
        pollIntervalMs={pollIntervalMs}
      />
      {current && (
        <>
          <MatchResultPanel match={current} resumes={resumes} vacancies={vacancies} />
          <RequirementCoverage analysis={current.analysis} />
          <MatchRecommendations recommendations={current.analysis.recommendations} />
        </>
      )}
      <MatchHistoryList
        matches={matches}
        resumes={resumes}
        vacancies={vacancies}
        onSelect={onSelect}
        onChanged={async () => {
          setCurrent(null);
          await refreshMatches();
        }}
      />
    </section>
  );
}
