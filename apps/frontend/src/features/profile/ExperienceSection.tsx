import { useState } from 'react';
import { AddExperienceSchema, type ExperienceDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { ConfirmButton } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors, toDateInput } from './profile-utils';

export function ExperienceSection({
  experiences,
  onAdded,
}: {
  experiences: ExperienceDto[];
  onAdded: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [bullets, setBullets] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = AddExperienceSchema.safeParse({
      company: company.trim(),
      title: title.trim(),
      startDate,
      ...(endDate ? { endDate } : {}),
      bullets: bullets
        .split('\n')
        .map((b) => b.trim())
        .filter(Boolean),
    });
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await api.addProfileExperience(parsed.data);
      setCompany('');
      setTitle('');
      setStartDate('');
      setEndDate('');
      setBullets('');
      await onAdded();
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('profile.experience.fail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="experience-heading" className="panel">
      <h3 id="experience-heading">{t('profile.experience.title')}</h3>
      {experiences.length === 0 ? (
        <p className="muted-note">{t('profile.experience.empty')}</p>
      ) : (
        <ul className="entry-list">
          {experiences.map((exp) => (
            <li key={exp.id} className="entry-card">
              <ConfirmButton
                className="ghost danger entry-remove"
                confirm={t('confirm.deleteExperience')}
                onConfirm={async () => {
                  await api.deleteProfileExperience(exp.id);
                  await onAdded();
                }}
              >
                {t('common.delete')}
              </ConfirmButton>
              <h5>
                {exp.title} — {exp.company}
              </h5>
              <p>
                {toDateInput(exp.startDate)} –{' '}
                {exp.endDate ? toDateInput(exp.endDate) : t('profile.experience.present')}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={onSubmit} noValidate className="inline-form">
        {formError && <p role="alert">{formError}</p>}
        <div>
          <label htmlFor="exp-company">{t('profile.experience.company')}</label>
          <input id="exp-company" value={company} onChange={(e) => setCompany(e.target.value)} />
          {errors.company && <p>{errors.company}</p>}
        </div>
        <div>
          <label htmlFor="exp-title">{t('profile.experience.role')}</label>
          <input id="exp-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          {errors.title && <p>{errors.title}</p>}
        </div>
        <div>
          <label htmlFor="exp-start">{t('profile.experience.start')}</label>
          <input
            id="exp-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          {errors.startDate && <p>{errors.startDate}</p>}
        </div>
        <div>
          <label htmlFor="exp-end">{t('profile.experience.end')}</label>
          <input
            id="exp-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="exp-bullets">{t('profile.experience.highlights')}</label>
          <textarea id="exp-bullets" value={bullets} onChange={(e) => setBullets(e.target.value)} />
        </div>
        <button type="submit" disabled={saving}>
          {saving ? t('profile.adding') : t('profile.experience.add')}
        </button>
      </form>
    </section>
  );
}
