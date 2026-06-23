import type { ResumeDto } from '@applypilot/shared-types';
import { ConfirmAction, StatusBadge } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { ParsedResumeSummary } from './ParsedResumeSummary';
import { ResumeParseButton } from './ResumeParseButton';
import { contentTypeLabel, formatBytes } from './resume-utils';

export function ResumeCard({
  resume,
  onChange,
  pollIntervalMs,
}: {
  resume: ResumeDto;
  onChange: () => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  return (
    <li>
      <article className="card">
        <h4>{resume.originalName}</h4>
        <dl className="detail-grid">
          <dt>{t('resumes.card.status')}</dt>
          <dd data-testid={`status-${resume.id}`}>
            <StatusBadge kind="resumeStatus" value={resume.status} />
          </dd>
          <dt>{t('resumes.card.type')}</dt>
          <dd>{contentTypeLabel(resume.contentType)}</dd>
          <dt>{t('resumes.card.size')}</dt>
          <dd>{formatBytes(resume.sizeBytes)}</dd>
          <dt>{t('resumes.card.uploaded')}</dt>
          <dd>{new Date(resume.createdAt).toLocaleString()}</dd>
        </dl>
        <div className="card-actions">
          <ResumeParseButton resume={resume} onChange={onChange} pollIntervalMs={pollIntervalMs} />
          <ConfirmAction
            variant="ghost"
            message={t('confirm.archiveResume')}
            confirmLabel={t('confirm.confirmArchive')}
            successToast={t('toast.archived')}
            onConfirm={async () => {
              await api.archiveResume(resume.id);
              await onChange();
            }}
          >
            {t('common.archive')}
          </ConfirmAction>
        </div>
        {resume.parsedContent && <ParsedResumeSummary parsed={resume.parsedContent} />}
      </article>
    </li>
  );
}
