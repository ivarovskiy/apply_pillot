import { useState } from 'react';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Input } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { formatBytes, putFileToPresigned, resolveContentType } from './resume-utils';

export function ResumeUploadForm({ onUploaded }: { onUploaded: () => void | Promise<void> }) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function onSelect(event: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    setSuccess(null);
    setFile(event.target.files?.[0] ?? null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!file) {
      setError(t('resumes.upload.chooseFile'));
      return;
    }
    const contentType = resolveContentType(file);
    if (!contentType) {
      setError(t('resumes.upload.unsupported'));
      return;
    }

    setUploading(true);
    try {
      const registered = await api.createResumeUpload({
        filename: file.name,
        contentType,
        size: file.size,
      });
      await putFileToPresigned(registered.upload, file);
      setSuccess(t('resumes.upload.success', { name: file.name }));
      setFile(null);
      await onUploaded();
    } catch (err) {
      if (err instanceof ApiClientError) setError(err.message);
      else setError(err instanceof Error ? err.message : t('resumes.upload.failed'));
    } finally {
      setUploading(false);
    }
  }

  return (
    <section aria-labelledby="upload-heading" className="card">
      <h3 id="upload-heading">{t('resumes.upload.title')}</h3>
      <form onSubmit={onSubmit} noValidate>
        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}
        <Field id="resume-file" label={t('resumes.upload.choose')}>
          <Input id="resume-file" type="file" accept=".pdf,.docx" onChange={onSelect} />
        </Field>
        {file && (
          <p data-testid="selected-file">
            {file.name} · {formatBytes(file.size)}
          </p>
        )}
        <Button type="submit" loading={uploading}>
          {uploading ? t('resumes.upload.uploading') : t('resumes.upload.submit')}
        </Button>
      </form>
    </section>
  );
}
