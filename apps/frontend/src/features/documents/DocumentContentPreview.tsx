import type {
  DocumentContentCoverLetterV1,
  DocumentContentResumeV1,
  DocumentVersionDto,
} from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { DocumentClaimList } from './DocumentClaimList';

export function DocumentContentPreview({ version }: { version: DocumentVersionDto }) {
  const { t } = useI18n();
  if (version.type === 'COVER_LETTER') {
    const content = version.content as DocumentContentCoverLetterV1;
    return (
      <div data-testid="cover-letter-preview" className="panel">
        <h4>{enumLabel(t, 'documentType', 'COVER_LETTER')}</h4>
        <p>
          {t('documents.preview.to')}: {content.recipient.role ?? '—'}
          {content.recipient.company ? ` — ${content.recipient.company}` : ''}
        </p>
        {content.paragraphs.map((p) => (
          <p key={p.id}>{p.text}</p>
        ))}
        <DocumentClaimList claims={content.claims} />
      </div>
    );
  }

  const content = version.content as DocumentContentResumeV1;
  return (
    <div data-testid="resume-preview" className="panel">
      <h4>{enumLabel(t, 'documentType', 'RESUME')}</h4>
      {content.sections.map((section) => (
        <section key={section.id}>
          <h5>{section.title}</h5>
          <ul>
            {section.items.map((item) => (
              <li key={item.id}>{item.text}</li>
            ))}
          </ul>
        </section>
      ))}
      <DocumentClaimList claims={content.claims} />
    </div>
  );
}
