import type { VacancyDto } from '@applypilot/shared-types';
import { ConfirmAction } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { VacancyExtractButton } from './VacancyExtractButton';
import { VacancyRequirementsSummary } from './VacancyRequirementsSummary';

export function VacancyCard({
  vacancy,
  onChange,
  pollIntervalMs,
}: {
  vacancy: VacancyDto;
  onChange: () => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  return (
    <li>
      <article className="card">
        <h4>{vacancy.title ?? t('documents.generate.untitled')}</h4>
        <dl className="detail-grid">
          {vacancy.company && (
            <>
              <dt>{t('vacancies.card.company')}</dt>
              <dd>{vacancy.company}</dd>
            </>
          )}
          {vacancy.location && (
            <>
              <dt>{t('vacancies.card.location')}</dt>
              <dd>{vacancy.location}</dd>
            </>
          )}
          <dt>{t('vacancies.card.source')}</dt>
          <dd>{enumLabel(t, 'sourceType', vacancy.sourceType)}</dd>
          <dt>{t('vacancies.card.requirements')}</dt>
          <dd data-testid={`requirements-count-${vacancy.id}`}>{vacancy.requirementsCount ?? 0}</dd>
          <dt>{t('vacancies.card.imported')}</dt>
          <dd>{new Date(vacancy.createdAt).toLocaleString()}</dd>
        </dl>
        <div className="card-actions">
          <VacancyExtractButton
            vacancy={vacancy}
            onChange={onChange}
            pollIntervalMs={pollIntervalMs}
          />
          <ConfirmAction
            variant="ghost"
            message={t('confirm.archiveVacancy')}
            confirmLabel={t('confirm.confirmArchive')}
            successToast={t('toast.vacancyArchived')}
            onConfirm={async () => {
              await api.archiveVacancy(vacancy.id);
              await onChange();
            }}
          >
            {t('common.archive')}
          </ConfirmAction>
        </div>
        {vacancy.normalized && <VacancyRequirementsSummary normalized={vacancy.normalized} />}
      </article>
    </li>
  );
}
