import { useState } from 'react';
import {
  type ApplicationDto,
  CreateApplicationSchema,
  type DocumentDto,
  type VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n/I18nProvider';

interface ApprovedVersion {
  id: string;
  version: number;
}

export function ApplicationCreateForm({
  vacancies,
  documents,
  onCreated,
}: {
  vacancies: VacancyDto[];
  documents: DocumentDto[];
  onCreated: (application: ApplicationDto) => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();

  const approvedVersionsFor = (vid: string, type: DocumentDto['type']): ApprovedVersion[] =>
    documents
      .filter((d) => d.type === type && d.vacancyId === vid)
      .flatMap((d) =>
        d.versions
          .filter((v) => v.status === 'APPROVED')
          .map((v) => ({ id: v.id, version: v.version })),
      );

  const [vacancyId, setVacancyId] = useState(() => vacancies[0]?.id ?? '');
  const [resumeVersionId, setResumeVersionId] = useState(
    () => approvedVersionsFor(vacancies[0]?.id ?? '', 'RESUME')[0]?.id ?? '',
  );
  const [coverLetterVersionId, setCoverLetterVersionId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resumeVersions = approvedVersionsFor(vacancyId, 'RESUME');
  const coverVersions = approvedVersionsFor(vacancyId, 'COVER_LETTER');

  function onVacancyChange(value: string) {
    setVacancyId(value);
    setResumeVersionId(approvedVersionsFor(value, 'RESUME')[0]?.id ?? '');
    setCoverLetterVersionId('');
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      vacancyId,
      resumeVersionId,
      ...(coverLetterVersionId ? { coverLetterVersionId } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };
    const parsed = CreateApplicationSchema.safeParse(payload);
    if (!parsed.success) {
      setError(t('applications.create.invalid'));
      return;
    }
    setSaving(true);
    try {
      const application = await api.createApplication(parsed.data);
      setNotes('');
      await onCreated(application);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t('applications.create.fail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="create-heading" className="panel">
      <h3 id="create-heading">{t('applications.create.title')}</h3>
      <form onSubmit={onSubmit} noValidate>
        {error && <p role="alert">{error}</p>}

        <div>
          <label htmlFor="app-vacancy">{t('applications.create.vacancy')}</label>
          {vacancies.length === 0 ? (
            <p className="muted-note">{t('applications.create.importFirst')}</p>
          ) : (
            <select
              id="app-vacancy"
              value={vacancyId}
              onChange={(e) => onVacancyChange(e.target.value)}
            >
              {vacancies.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title ?? t('documents.generate.untitled')}
                  {v.company ? ` — ${v.company}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="app-resume-version">{t('applications.create.resumeVersion')}</label>
          {resumeVersions.length === 0 ? (
            <p className="muted-note">{t('applications.create.needResume')}</p>
          ) : (
            <select
              id="app-resume-version"
              value={resumeVersionId}
              onChange={(e) => setResumeVersionId(e.target.value)}
            >
              {resumeVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {t('applications.create.resumeOption', { version: v.version })}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="app-cover-version">{t('applications.create.coverVersion')}</label>
          {coverVersions.length === 0 ? (
            <p className="muted-note">{t('applications.create.needCover')}</p>
          ) : (
            <select
              id="app-cover-version"
              value={coverLetterVersionId}
              onChange={(e) => setCoverLetterVersionId(e.target.value)}
            >
              <option value="">{t('common.none')}</option>
              {coverVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {t('applications.create.coverOption', { version: v.version })}
                </option>
              ))}
            </select>
          )}
        </div>

        <div>
          <label htmlFor="app-notes">{t('applications.create.notes')}</label>
          <textarea id="app-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <button type="submit" disabled={saving || !vacancyId || !resumeVersionId}>
          {saving ? t('applications.create.creating') : t('applications.create.submit')}
        </button>
      </form>
    </section>
  );
}
