import { useState } from 'react';
import { ImportVacancySchema } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Input, Textarea } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { pickFirstErrors } from './vacancy-utils';

type Mode = 'paste' | 'url';

export function VacancyImportForm({ onImported }: { onImported: () => void | Promise<void> }) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>('paste');
  const [raw, setRaw] = useState('');
  const [url, setUrl] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSuccess(null);

    const payload =
      mode === 'paste'
        ? { sourceType: 'PASTE' as const, raw }
        : { sourceType: 'URL' as const, url };
    const parsed = ImportVacancySchema.safeParse(payload);
    if (!parsed.success) {
      setErrors(pickFirstErrors(parsed.error.flatten().fieldErrors));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const vacancy = await api.importVacancy(parsed.data);
      setSuccess(
        t('vacancies.import.success', {
          title: vacancy.title ?? t('vacancies.import.defaultTitle'),
        }),
      );
      if (mode === 'paste') setRaw('');
      else setUrl('');
      await onImported();
    } catch (error) {
      setFormError(error instanceof ApiClientError ? error.message : t('vacancies.import.fail'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-labelledby="import-heading" className="panel">
      <h3 id="import-heading">{t('vacancies.import.title')}</h3>
      <div className="method-grid">
        <button
          type="button"
          className={`method-card${mode === 'paste' ? ' selected' : ''}`}
          aria-pressed={mode === 'paste'}
          onClick={() => setMode('paste')}
        >
          <h4>{t('vacancies.method.paste.title')}</h4>
          <p>{t('vacancies.method.paste.desc')}</p>
        </button>
        <button
          type="button"
          className={`method-card${mode === 'url' ? ' selected' : ''}`}
          aria-pressed={mode === 'url'}
          onClick={() => setMode('url')}
        >
          <h4>{t('vacancies.method.url.title')}</h4>
          <p>{t('vacancies.method.url.desc')}</p>
        </button>
      </div>
      <form onSubmit={onSubmit} noValidate>
        {formError && <p role="alert">{formError}</p>}
        {success && <p role="status">{success}</p>}

        {mode === 'paste' ? (
          <Field id="vacancy-text" label={t('vacancies.import.textLabel')} error={errors.raw}>
            <Textarea
              id="vacancy-text"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              rows={8}
            />
          </Field>
        ) : (
          <Field
            id="vacancy-url"
            label={t('vacancies.import.urlLabel')}
            hint={t('vacancies.import.urlNote')}
            error={errors.url}
          >
            <Input id="vacancy-url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </Field>
        )}

        <Button type="submit" loading={saving}>
          {saving ? t('vacancies.import.importing') : t('vacancies.import.submit')}
        </Button>
      </form>
    </section>
  );
}
