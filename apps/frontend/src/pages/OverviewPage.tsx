import { useCallback, useEffect, useState } from 'react';
import type {
  ApplicationDto,
  DocumentDto,
  ProfileDto,
  ResumeDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../lib/api-client';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import {
  Callout,
  CtaLink,
  ErrorState,
  LoadingState,
  Panel,
  Pill,
  StatCard,
  type Step,
  Stepper,
  WorkspaceHeader,
} from '../components/ui';
import { computeNextStep, computeStats } from '../features/overview/overview-utils';

interface Data {
  profile: ProfileDto;
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  matches: number;
  documents: DocumentDto[];
  applications: ApplicationDto[];
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: Data }
  | { status: 'error'; message: string };

export function OverviewPage() {
  const { api, user } = useAuth();
  const { t } = useI18n();
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const [profile, resumes, vacancies, matches, documents, applications] = await Promise.all([
        api.getProfile(),
        api.listResumes(),
        api.listVacancies(),
        api.listMatches(),
        api.listDocuments(),
        api.listApplications(),
      ]);
      setState({
        status: 'ready',
        data: { profile, resumes, vacancies, matches: matches.length, documents, applications },
      });
    } catch (error) {
      setState({
        status: 'error',
        message: error instanceof ApiClientError ? error.message : t('overview.loadError'),
      });
    }
  }, [api, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby="overview-heading">
      <WorkspaceHeader
        id="overview-heading"
        title={t('overview.title')}
        subtitle={user ? t('overview.signedInAs', { email: user.email }) : undefined}
      />

      {state.status === 'loading' && <LoadingState lines={4} label={t('overview.loading')} />}
      {state.status === 'error' && (
        <ErrorState message={state.message} onRetry={() => void load()} />
      )}

      {state.status === 'ready' &&
        (() => {
          const stats = computeStats(state.data);
          const nextStep = computeNextStep(stats);
          const done = {
            profile: stats.profileComplete,
            resume: stats.parsedResumes > 0,
            vacancy: stats.normalizedVacancies > 0,
            match: stats.matches > 0,
            documents: stats.approvedDocuments > 0,
            application: stats.applications > 0,
          };
          const order: Array<[keyof typeof done, string]> = [
            ['profile', t('nav.profile')],
            ['resume', t('nav.resumes')],
            ['vacancy', t('nav.vacancies')],
            ['match', t('nav.matches')],
            ['documents', t('nav.documents')],
            ['application', t('nav.applications')],
          ];
          const firstTodo = order.find(([k]) => !done[k])?.[0];
          const steps: Step[] = order.map(([k, label]) => ({
            id: k,
            label,
            state: done[k] ? 'done' : k === firstTodo ? 'current' : 'todo',
          }));

          return (
            <>
              <div className="hero">
                <div>
                  <h2>{t('overview.welcome')}</h2>
                  <p>{t('overview.welcomeSub')}</p>
                  <p className="hero-note">{t('overview.phaseNote')}</p>
                </div>
              </div>

              <Panel title={t('overview.journey')}>
                <Stepper steps={steps} />
              </Panel>

              <Callout tone="info" title={t('overview.nextStep')}>
                <p data-testid="next-step" style={{ margin: 0 }}>
                  <span data-testid="next-step-text">{t(nextStep.key)}</span>
                </p>
                {nextStep.key !== 'next.done' && (
                  <p style={{ margin: '0.5rem 0 0' }}>
                    <CtaLink to={nextStep.to}>{t('overview.go')}</CtaLink>
                  </p>
                )}
              </Callout>

              <h3 className="section-title">{t('overview.statusTitle')}</h3>
              <div className="card-grid">
                <StatCard
                  id="profile"
                  icon="profile"
                  title={t('nav.profile')}
                  value={
                    stats.profileComplete
                      ? t('overview.profile.complete')
                      : t('overview.profile.missing')
                  }
                  badge={
                    <Pill tone={stats.profileComplete ? 'ok' : 'warn'}>
                      {stats.profileComplete ? t('common.yes') : t('common.no')}
                    </Pill>
                  }
                  to="/app/profile"
                  cta={t('overview.profile.cta')}
                />
                <StatCard
                  id="resumes"
                  icon="resumes"
                  title={t('nav.resumes')}
                  value={t('overview.resumes.summary', {
                    uploaded: stats.uploadedResumes,
                    parsed: stats.parsedResumes,
                  })}
                  to="/app/resumes"
                  cta={
                    stats.uploadedResumes === 0
                      ? t('overview.resumes.upload')
                      : stats.parsedResumes < stats.uploadedResumes
                        ? t('overview.resumes.parse')
                        : t('overview.resumes.go')
                  }
                />
                <StatCard
                  id="vacancies"
                  icon="vacancies"
                  title={t('nav.vacancies')}
                  value={t('overview.vacancies.summary', {
                    imported: stats.importedVacancies,
                    normalized: stats.normalizedVacancies,
                  })}
                  to="/app/vacancies"
                  cta={
                    stats.importedVacancies === 0
                      ? t('overview.vacancies.import')
                      : stats.normalizedVacancies < stats.importedVacancies
                        ? t('overview.vacancies.extract')
                        : t('overview.vacancies.go')
                  }
                />
                <StatCard
                  id="matches"
                  icon="matches"
                  title={t('nav.matches')}
                  value={t('overview.matches.summary', { count: stats.matches })}
                  to="/app/matches"
                  cta={
                    stats.parsedResumes > 0 && stats.normalizedVacancies > 0 && stats.matches === 0
                      ? t('overview.matches.run')
                      : t('overview.matches.go')
                  }
                />
                <StatCard
                  id="documents"
                  icon="documents"
                  title={t('nav.documents')}
                  value={t('overview.documents.summary', {
                    count: stats.documents,
                    approved: stats.approvedDocuments,
                  })}
                  to="/app/documents"
                  cta={
                    stats.matches > 0 && stats.documents === 0
                      ? t('overview.documents.generate')
                      : t('overview.documents.go')
                  }
                />
                <StatCard
                  id="applications"
                  icon="applications"
                  title={t('nav.applications')}
                  value={t('overview.applications.summary', {
                    count: stats.applications,
                    submitted: stats.submittedApplications,
                  })}
                  to="/app/applications"
                  cta={
                    stats.approvedDocuments > 0 && stats.applications === 0
                      ? t('overview.applications.create')
                      : t('overview.applications.go')
                  }
                />
              </div>
            </>
          );
        })()}
    </section>
  );
}
