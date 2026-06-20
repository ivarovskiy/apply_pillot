import { useState } from 'react';
import { type ProfileDto, UpdateProfileSchema } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors, trimmedOrUndefined } from './profile-utils';

interface LinkRow {
  key: string;
  value: string;
}

export function ProfileBasicForm({
  profile,
  onSaved,
}: {
  profile: ProfileDto;
  onSaved: (profile: ProfileDto) => void;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [headline, setHeadline] = useState(profile.headline ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [summary, setSummary] = useState(profile.summary ?? '');
  const [links, setLinks] = useState<LinkRow[]>(
    Object.entries(profile.links ?? {}).map(([key, value]) => ({ key, value })),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  function updateLink(index: number, patch: Partial<LinkRow>) {
    setLinks((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSuccess(false);

    const linkEntries = links
      .map((row) => [row.key.trim(), row.value.trim()] as const)
      .filter(([key, value]) => key.length > 0 && value.length > 0);
    const payload = {
      headline: trimmedOrUndefined(headline),
      location: trimmedOrUndefined(location),
      summary: trimmedOrUndefined(summary),
      links: linkEntries.length > 0 ? Object.fromEntries(linkEntries) : undefined,
    };

    const parsed = UpdateProfileSchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const updated = await api.updateProfile(parsed.data);
      onSaved(updated);
      setSuccess(true);
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('profile.basic.saveFail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-labelledby="basic-heading" className="panel">
      <h3 id="basic-heading">{t('profile.basic.title')}</h3>
      {formError && <p role="alert">{formError}</p>}
      {success && <p role="status">{t('profile.basic.saved')}</p>}
      <div>
        <label htmlFor="headline">{t('profile.basic.headline')}</label>
        <input id="headline" value={headline} onChange={(e) => setHeadline(e.target.value)} />
        {errors.headline && <p>{errors.headline}</p>}
      </div>
      <div>
        <label htmlFor="location">{t('profile.basic.location')}</label>
        <input id="location" value={location} onChange={(e) => setLocation(e.target.value)} />
        {errors.location && <p>{errors.location}</p>}
      </div>
      <div>
        <label htmlFor="summary">{t('profile.basic.summary')}</label>
        <textarea id="summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
        {errors.summary && <p>{errors.summary}</p>}
      </div>
      <fieldset className="segmented">
        <legend>{t('profile.basic.links')}</legend>
        {links.length === 0 && <p className="muted-note">{t('profile.basic.noLinks')}</p>}
        {links.map((row, index) => (
          <div key={index} className="inline-form">
            <input
              aria-label={t('profile.basic.linkLabelAria', { n: index + 1 })}
              placeholder={t('profile.basic.linkLabelPh')}
              value={row.key}
              onChange={(e) => updateLink(index, { key: e.target.value })}
            />
            <input
              aria-label={t('profile.basic.linkUrlAria', { n: index + 1 })}
              placeholder="https://…"
              value={row.value}
              onChange={(e) => updateLink(index, { value: e.target.value })}
            />
            <button
              type="button"
              className="ghost"
              onClick={() => setLinks((rows) => rows.filter((_, i) => i !== index))}
            >
              {t('profile.basic.remove')}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="ghost"
          onClick={() => setLinks((rows) => [...rows, { key: '', value: '' }])}
        >
          {t('profile.basic.addLink')}
        </button>
      </fieldset>
      <button type="submit" disabled={saving}>
        {saving ? t('profile.basic.saving') : t('profile.basic.save')}
      </button>
    </form>
  );
}
