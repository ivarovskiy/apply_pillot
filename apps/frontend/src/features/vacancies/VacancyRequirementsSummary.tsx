import type { VacancyNormalizedV1 } from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { summarizeRequirements } from './vacancy-utils';

export function VacancyRequirementsSummary({ normalized }: { normalized: VacancyNormalizedV1 }) {
  const { t } = useI18n();
  const summary = summarizeRequirements(normalized);
  const mustHave = normalized.requirements.filter((r) => r.mustHave);
  const optional = normalized.requirements.filter((r) => !r.mustHave);
  return (
    <div data-testid="requirements-summary" className="panel">
      <h4>{t('vacancies.requirements.title')}</h4>
      <ul>
        {normalized.seniority && (
          <li>
            {t('vacancies.req.seniority')}: {normalized.seniority}
          </li>
        )}
        {normalized.employmentType && (
          <li>
            {t('vacancies.req.employment')}: {normalized.employmentType}
          </li>
        )}
        {normalized.remotePolicy && (
          <li>
            {t('vacancies.req.remote')}: {normalized.remotePolicy}
          </li>
        )}
        <li>
          {t('vacancies.req.total')}: {summary.total}
        </li>
        <li>
          {t('vacancies.requirements.mustHave')}: {summary.mustHave}
        </li>
        <li>
          {t('vacancies.requirements.optional')}: {summary.optional}
        </li>
        <li>
          {t('vacancies.req.responsibilities')}: {summary.responsibilities}
        </li>
        <li>
          {t('vacancies.req.benefits')}: {summary.benefits}
        </li>
      </ul>
      {Object.keys(summary.byType).length > 0 && (
        <ul aria-label={t('vacancies.req.byType')} className="chip-row">
          {Object.entries(summary.byType).map(([type, count]) => (
            <li key={type} className="chip">
              {enumLabel(t, 'requirementType', type)}: {count}
            </li>
          ))}
        </ul>
      )}

      {mustHave.length > 0 && (
        <div className="req-group" data-testid="must-have-group">
          <h5>{t('vacancies.req.mustHaveGroup')}</h5>
          <ul className="chip-row">
            {mustHave.map((req) => (
              <li key={req.id} className="chip">
                {req.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {optional.length > 0 && (
        <div className="req-group" data-testid="optional-group">
          <h5>{t('vacancies.req.optionalGroup')}</h5>
          <ul className="chip-row">
            {optional.map((req) => (
              <li key={req.id} className="chip">
                {req.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
