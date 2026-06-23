import { useState } from 'react';
import {
  type ApplicationDto,
  CreateApplicationSchema,
  type DocumentDto,
  type VacancyDto,
} from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Select, Textarea } from '../../components/ui';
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

        <Field id="app-vacancy" label={t('applications.create.vacancy')}>
          {vacancies.length === 0 ? (
            <p className="muted-note">{t('applications.create.importFirst')}</p>
          ) : (
            <Select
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
            </Select>
          )}
        </Field>

        <Field id="app-resume-version" label={t('applications.create.resumeVersion')}>
          {resumeVersions.length === 0 ? (
            <p className="muted-note">{t('applications.create.needResume')}</p>
          ) : (
            <Select
              id="app-resume-version"
              value={resumeVersionId}
              onChange={(e) => setResumeVersionId(e.target.value)}
            >
              {resumeVersions.map((v) => (
                <option key={v.id} value={v.id}>
                  {t('applications.create.resumeOption', { version: v.version })}
                </option>
              ))}
            </Select>
          )}
        </Field>

        <Field id="app-cover-version" label={t('applications.create.coverVersion')}>
          {coverVersions.length === 0 ? (
            <p className="muted-note">{t('applications.create.needCover')}</p>
          ) : (
            <Select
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
            </Select>
          )}
        </Field>

        <Field id="app-notes" label={t('applications.create.notes')}>
          <Textarea id="app-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <Button type="submit" disabled={saving || !vacancyId || !resumeVersionId} loading={saving}>
          {saving ? t('applications.create.creating') : t('applications.create.submit')}
        </Button>
      </form>
    </section>
  );
}
