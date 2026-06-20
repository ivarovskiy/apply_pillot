import type { ResumeDocumentClaim } from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function DocumentClaimList({ claims }: { claims: ResumeDocumentClaim[] }) {
  const { t } = useI18n();
  return (
    <div data-testid="document-claims">
      <h5>{t('documents.claims.count', { count: claims.length })}</h5>
      {claims.length === 0 ? (
        <p>{t('documents.claims.none')}</p>
      ) : (
        <ul className="claim-list">
          {claims.map((claim) => (
            <li key={claim.id}>
              <span>{claim.text}</span>
              {' — '}
              <em data-testid={`provenance-${claim.id}`}>
                {enumLabel(t, 'provenance', claim.provenance)}
              </em>
              {' · '}
              <em data-testid={`policy-${claim.id}`}>
                {enumLabel(t, 'claimPolicy', claim.claimPolicy)}
              </em>
              {` · ${t('documents.claims.evidence')}: `}
              {claim.evidenceFactIds.length}
              {claim.userClaimId && ` · ${t('documents.claims.fromYours')}`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
