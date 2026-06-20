import type { MatchResultDto, ResumeDto, VacancyDto } from '@applypilot/shared-types';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { scoreLabelKey } from './match-utils';

export function MatchResultPanel({
  match,
  resumes,
  vacancies,
}: {
  match: MatchResultDto;
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
}) {
  const { t } = useI18n();
  const resume = resumes.find((r) => r.id === match.resumeId) ?? null;
  const vacancy = vacancies.find((v) => v.id === match.vacancyId) ?? null;

  return (
    <section aria-labelledby="result-heading" data-testid="match-result" className="panel">
      <h3 id="result-heading">{t('matches.result.title')}</h3>
      <p className="score-line">
        <strong data-testid="match-score" className="score-number">
          {match.score}
        </strong>{' '}
        / 100 —{' '}
        <span data-testid="score-label">{t(`matches.score.${scoreLabelKey(match.score)}`)}</span>
      </p>
      <p className="muted-note">{t('matches.score.help')}</p>
      <dl className="detail-grid">
        <dt>{t('matches.result.vacancy')}</dt>
        <dd>{vacancy?.title ?? match.vacancyId}</dd>
        <dt>{t('matches.result.resume')}</dt>
        <dd>{resume?.originalName ?? match.resumeId ?? '—'}</dd>
        <dt>{t('matches.result.scoringVersion')}</dt>
        <dd>{match.scoringVersion}</dd>
        <dt>{t('matches.result.embeddingModel')}</dt>
        <dd>{match.embeddingModel}</dd>
        <dt>{t('matches.result.created')}</dt>
        <dd>{new Date(match.createdAt).toLocaleString()}</dd>
      </dl>
      {match.isDegraded && (
        <p role="alert">
          {t('matches.result.degraded', {
            reason: match.degradedReason ?? t('matches.result.unknownReason'),
          })}
        </p>
      )}
    </section>
  );
}
