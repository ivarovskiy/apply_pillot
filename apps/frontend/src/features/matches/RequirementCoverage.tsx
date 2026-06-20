import type { MatchAnalysisV1, MatchRequirementAnalysis } from '@applypilot/shared-types';
import { useI18n } from '../../lib/i18n/I18nProvider';
import type { Translate } from '../../lib/i18n/I18nProvider';

function RequirementItem({
  requirement,
  t,
}: {
  requirement: MatchRequirementAnalysis;
  t: Translate;
}) {
  const missingMustHave = requirement.coverage === 0 && requirement.mustHave;
  return (
    <li data-must-have-missing={missingMustHave ? 'true' : undefined} className="entry-card">
      <span>{requirement.requirementText}</span>{' '}
      {requirement.mustHave && <strong>{t('matches.cov.mustHave')}</strong>}
      <ul>
        <li>
          {t('matches.cov.coverage')}: {Math.round(requirement.coverage * 100)}%
        </li>
        {requirement.matchedKeywords.length > 0 && (
          <li>
            {t('matches.cov.matched')}: {requirement.matchedKeywords.join(', ')}
          </li>
        )}
        <li>
          {t('matches.cov.evidence')}: {requirement.evidenceFactIds.length}
        </li>
      </ul>
    </li>
  );
}

export function RequirementCoverage({ analysis }: { analysis: MatchAnalysisV1 }) {
  const { t } = useI18n();
  const covered = analysis.requirements.filter((r) => r.coverage > 0);
  const missing = analysis.requirements.filter((r) => r.coverage === 0);

  return (
    <section aria-labelledby="coverage-heading" className="panel">
      <h3 id="coverage-heading">{t('matches.cov.title')}</h3>

      <div className="two-col">
        <div>
          <h4>{t('matches.cov.covered', { count: covered.length })}</h4>
          {covered.length === 0 ? (
            <p className="muted-note">{t('matches.cov.noCovered')}</p>
          ) : (
            <ul data-testid="covered-list" className="entry-list">
              {covered.map((r) => (
                <RequirementItem key={r.requirementId} requirement={r} t={t} />
              ))}
            </ul>
          )}
        </div>

        <div>
          <h4>{t('matches.cov.missing', { count: missing.length })}</h4>
          {missing.length === 0 ? (
            <p className="muted-note">{t('matches.cov.noMissing')}</p>
          ) : (
            <ul data-testid="missing-list" className="entry-list">
              {missing.map((r) => (
                <RequirementItem key={r.requirementId} requirement={r} t={t} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
