import type { ApplicationDetailDto, ApplicationEventDto } from '@applypilot/shared-types';
import { StatusBadge } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { ApplicationStatusActions } from './ApplicationStatusActions';
import { ApplicationTimeline } from './ApplicationTimeline';

interface SnapshotShape {
  submittedAt?: string;
  resumeVersionId?: string;
  coverLetterVersionId?: string | null;
  resume?: { contentHash?: string; snapshotHash?: string; fileKey?: string | null };
  coverLetter?: { contentHash?: string; snapshotHash?: string; fileKey?: string | null } | null;
}

export function ApplicationDetailPanel({
  detail,
  events,
  onChanged,
}: {
  detail: ApplicationDetailDto;
  events: ApplicationEventDto[];
  onChanged: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const snapshot = detail.submissionSnapshot as SnapshotShape | null;

  return (
    <section
      aria-labelledby="detail-heading"
      data-testid="application-detail"
      className="card detail-card"
    >
      <h3 id="detail-heading">{t('applications.detail.heading')}</h3>
      <dl className="detail-grid">
        <dt>{t('applications.detail.status')}</dt>
        <dd data-testid="detail-status">
          <StatusBadge kind="applicationStatus" value={detail.currentStatus} />
        </dd>
        <dt>{t('applications.detail.vacancy')}</dt>
        <dd>
          {detail.vacancy.title ?? detail.vacancyId}
          {detail.vacancy.company ? ` — ${detail.vacancy.company}` : ''}
        </dd>
        <dt>{t('applications.detail.notes')}</dt>
        <dd>{detail.notes ?? '—'}</dd>
        <dt>{t('applications.detail.resumeVersion')}</dt>
        <dd>{detail.resumeVersionId ?? '—'}</dd>
        <dt>{t('applications.detail.coverVersion')}</dt>
        <dd>{detail.coverLetterVersionId ?? '—'}</dd>
        <dt>{t('applications.detail.appliedAt')}</dt>
        <dd>{detail.appliedAt ? new Date(detail.appliedAt).toLocaleString() : '—'}</dd>
        <dt>{t('applications.detail.created')}</dt>
        <dd>{new Date(detail.createdAt).toLocaleString()}</dd>
      </dl>

      {snapshot && (
        <div data-testid="submission-snapshot" className="snapshot">
          <h4>{t('applications.snapshot.title')}</h4>
          <ul>
            {snapshot.submittedAt && (
              <li>
                {t('applications.snapshot.submittedAt')}: {snapshot.submittedAt}
              </li>
            )}
            {snapshot.resumeVersionId && (
              <li>
                {t('applications.detail.resumeVersion')}: {snapshot.resumeVersionId}
              </li>
            )}
            {snapshot.coverLetterVersionId && (
              <li>
                {t('applications.detail.coverVersion')}: {snapshot.coverLetterVersionId}
              </li>
            )}
            {snapshot.resume?.contentHash && (
              <li>
                {t('applications.snapshot.resumeContentHash')}: {snapshot.resume.contentHash}
              </li>
            )}
            {snapshot.resume?.snapshotHash && (
              <li>
                {t('applications.snapshot.resumeSnapshotHash')}: {snapshot.resume.snapshotHash}
              </li>
            )}
            {snapshot.resume?.fileKey && (
              <li>
                {t('applications.snapshot.resumeFile')}: {snapshot.resume.fileKey}
              </li>
            )}
          </ul>
        </div>
      )}

      <ApplicationStatusActions application={detail} onChanged={onChanged} />
      <ApplicationTimeline events={events} />
    </section>
  );
}
