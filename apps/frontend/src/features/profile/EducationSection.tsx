import { useState } from 'react';
import { AddEducationSchema, type EducationDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, ConfirmAction, Field, Input } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors, trimmedOrUndefined } from './profile-utils';

export function EducationSection({
  educations,
  onAdded,
}: {
  educations: EducationDto[];
  onAdded: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [institution, setInstitution] = useState('');
  const [degree, setDegree] = useState('');
  const [field, setField] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = AddEducationSchema.safeParse({
      institution: institution.trim(),
      degree: trimmedOrUndefined(degree),
      field: trimmedOrUndefined(field),
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    });
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.addProfileEducation(parsed.data);
      setInstitution('');
      setDegree('');
      setField('');
      setStartDate('');
      setEndDate('');
      await onAdded();
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('profile.education.fail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="education-heading" className="panel">
      <h3 id="education-heading">{t('profile.education.title')}</h3>
      {educations.length === 0 ? (
        <p className="muted-note">{t('profile.education.empty')}</p>
      ) : (
        <ul className="entry-list">
          {educations.map((edu) => (
            <li key={edu.id} className="entry-card">
              <ConfirmAction
                variant="ghost"
                className="danger entry-remove"
                message={t('confirm.deleteEducation')}
                successToast={t('toast.removed')}
                onConfirm={async () => {
                  await api.deleteProfileEducation(edu.id);
                  await onAdded();
                }}
              >
                {t('common.delete')}
              </ConfirmAction>
              <h5>{edu.institution}</h5>
              {(edu.degree || edu.field) && (
                <p>
                  {edu.degree ?? ''}
                  {edu.degree && edu.field ? ', ' : ''}
                  {edu.field ?? ''}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSubmit} noValidate className="inline-form">
        {formError && <p role="alert">{formError}</p>}
        <Field
          id="edu-institution"
          label={t('profile.education.institution')}
          error={errors.institution}
        >
          <Input
            id="edu-institution"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
          />
        </Field>
        <Field id="edu-degree" label={t('profile.education.degree')}>
          <Input id="edu-degree" value={degree} onChange={(e) => setDegree(e.target.value)} />
        </Field>
        <Field id="edu-field" label={t('profile.education.field')}>
          <Input id="edu-field" value={field} onChange={(e) => setField(e.target.value)} />
        </Field>
        <Field id="edu-start" label={t('profile.education.start')}>
          <Input
            id="edu-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </Field>
        <Field id="edu-end" label={t('profile.education.end')}>
          <Input
            id="edu-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </Field>
        <Button type="submit" loading={saving}>
          {saving ? t('profile.adding') : t('profile.education.add')}
        </Button>
      </form>
    </section>
  );
}
