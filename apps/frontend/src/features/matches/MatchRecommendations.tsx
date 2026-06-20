import type { MatchRecommendation } from '@applypilot/shared-types';
import { Pill } from '../../components/ui';
import { enumLabel, enumTone, humanizeEnum } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { PRIORITY_RANK } from './match-utils';

export function MatchRecommendations({
  recommendations,
}: {
  recommendations: MatchRecommendation[];
}) {
  const { t } = useI18n();
  // HIGH first, then MEDIUM, then LOW (stable within priority).
  const ordered = [...recommendations].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  );

  return (
    <section aria-labelledby="recommendations-heading">
      <h3 id="recommendations-heading">{t('matches.recommendations.title')}</h3>
      {ordered.length === 0 ? (
        <p>{t('matches.recommendations.none')}</p>
      ) : (
        <ul data-testid="recommendations-list" className="recommendation-list">
          {ordered.map((rec) => (
            <li key={rec.id} className="card">
              <p className="rec-meta">
                <Pill tone={enumTone(rec.priority)}>{enumLabel(t, 'priority', rec.priority)}</Pill>{' '}
                · {humanizeEnum(rec.type)} ·{' '}
                <em data-testid={`claim-policy-${rec.id}`}>
                  {enumLabel(t, 'claimPolicy', rec.claimPolicy)}
                </em>
              </p>
              <p>{rec.text}</p>
              <p className="muted-note">{rec.reason}</p>
              {rec.matchedKeywords.length > 0 && (
                <p>
                  {t('matches.rec.matched')}: {rec.matchedKeywords.join(', ')}
                </p>
              )}
              {rec.missingKeywords.length > 0 && (
                <p>
                  {t('matches.rec.missing')}: {rec.missingKeywords.join(', ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
