import type { DocumentDto } from '@applypilot/shared-types';
import { ConfirmButton, CtaLink, EmptyState } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function DocumentList({
  documents,
  onSelectVersion,
  onChanged,
}: {
  documents: DocumentDto[];
  onSelectVersion: (versionId: string) => void | Promise<void>;
  onChanged?: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  if (documents.length === 0) {
    return (
      <EmptyState title={t('empty.documents')}>
        <CtaLink to="/app/matches" variant="secondary">
          {t('empty.documents.cta')}
        </CtaLink>
      </EmptyState>
    );
  }
  return (
    <ul>
      {documents.map((doc) => (
        <li key={doc.id}>
          <article className="card document-card">
            <div className="section-header">
              <h4>
                {t('documents.meta', {
                  type: enumLabel(t, 'documentType', doc.type),
                  mode: enumLabel(t, 'generationMode', doc.generationMode),
                })}
              </h4>
              <ConfirmButton
                confirm={t('confirm.archiveDocument')}
                onConfirm={async () => {
                  await api.archiveDocument(doc.id);
                  await onChanged?.();
                }}
              >
                {t('common.archive')}
              </ConfirmButton>
            </div>
            <ul className="version-list">
              {doc.versions.map((v) => (
                <li key={v.id}>
                  {t('documents.versionLine', {
                    version: v.version,
                    status: enumLabel(t, 'versionStatus', v.status),
                    verification: enumLabel(t, 'verificationStatus', v.verificationStatus),
                  })}{' '}
                  <button type="button" onClick={() => onSelectVersion(v.id)}>
                    {t('common.view')}
                  </button>
                </li>
              ))}
            </ul>
          </article>
        </li>
      ))}
    </ul>
  );
}
