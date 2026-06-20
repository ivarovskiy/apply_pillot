import type { DocumentVersionDto } from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { DocumentActions } from './DocumentActions';
import { DocumentContentPreview } from './DocumentContentPreview';
import { isReviewRequired } from './document-utils';

export function DocumentVersionPanel({
  version,
  onChange,
}: {
  version: DocumentVersionDto;
  onChange: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const submittable = (version.content as { submittable?: boolean }).submittable ?? false;
  const reviewRequired = isReviewRequired(version.verificationStatus, submittable);

  return (
    <section
      aria-labelledby="version-heading"
      data-testid="version-panel"
      className="card detail-card"
    >
      <h3 id="version-heading">{t('documents.version.heading')}</h3>
      {reviewRequired && (
        <p role="alert" data-testid="review-warning" className="error-banner">
          {t('documents.version.reviewWarning')}
        </p>
      )}
      <dl className="detail-grid">
        <dt>{t('documents.version.fType')}</dt>
        <dd>{enumLabel(t, 'documentType', version.type)}</dd>
        <dt>{t('documents.version.fVersion')}</dt>
        <dd>{version.version}</dd>
        <dt>{t('documents.version.fStatus')}</dt>
        <dd data-testid="version-status">{enumLabel(t, 'versionStatus', version.status)}</dd>
        <dt>{t('documents.version.fVerification')}</dt>
        <dd data-testid="version-verification">
          {enumLabel(t, 'verificationStatus', version.verificationStatus)}
        </dd>
        <dt>{t('documents.version.fUnverified')}</dt>
        <dd>{version.unverifiedClaimCount}</dd>
        <dt>{t('documents.version.fSubmittable')}</dt>
        <dd>{submittable ? t('common.yes') : t('common.no')}</dd>
        <dt>{t('documents.version.fContentHash')}</dt>
        <dd>{version.contentHash}</dd>
        <dt>{t('documents.version.fSnapshotHash')}</dt>
        <dd>{version.snapshotHash}</dd>
      </dl>
      <DocumentActions version={version} onChange={onChange} />
      <DocumentContentPreview version={version} />
    </section>
  );
}
