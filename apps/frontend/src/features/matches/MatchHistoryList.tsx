import type { MatchResultDto, ResumeDto, VacancyDto } from '@applypilot/shared-types';
import { ConfirmButton, CtaLink, EmptyState } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function MatchHistoryList({
  matches,
  resumes,
  vacancies,
  onSelect,
  onChanged,
}: {
  matches: MatchResultDto[];
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  onSelect: (id: string) => void | Promise<void>;
  onChanged?: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  return (
    <section aria-labelledby="history-heading">
      <h3 id="history-heading">{t('matches.history.title')}</h3>
      {matches.length === 0 ? (
        <EmptyState title={t('empty.matches')}>
          <CtaLink to="/app/resumes" variant="secondary">
            {t('empty.matches.resume')}
          </CtaLink>{' '}
          <CtaLink to="/app/vacancies" variant="secondary">
            {t('empty.matches.vacancy')}
          </CtaLink>
        </EmptyState>
      ) : (
        <table>
          <thead>
            <tr>
              <th>{t('app.col.score')}</th>
              <th>{t('app.col.vacancy')}</th>
              <th>{t('app.col.resume')}</th>
              <th>{t('app.col.created')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {matches.map((match) => {
              const vacancy = vacancies.find((v) => v.id === match.vacancyId);
              const resume = resumes.find((r) => r.id === match.resumeId);
              return (
                <tr key={match.id}>
                  <td>{match.score}</td>
                  <td>{vacancy?.title ?? match.vacancyId}</td>
                  <td>{resume?.originalName ?? match.resumeId ?? '—'}</td>
                  <td>{new Date(match.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" onClick={() => onSelect(match.id)}>
                        {t('common.view')}
                      </button>
                      <ConfirmButton
                        confirm={t('confirm.archiveMatch')}
                        onConfirm={async () => {
                          await api.archiveMatch(match.id);
                          await onChanged?.();
                        }}
                      >
                        {t('common.archive')}
                      </ConfirmButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
