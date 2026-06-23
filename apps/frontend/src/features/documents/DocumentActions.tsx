import { useState } from 'react';
import type { DocumentVersionDto, RenderFormat } from '@applypilot/shared-types';
import { RENDER_FORMATS } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Select } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function DocumentActions({
  version,
  onChange,
}: {
  version: DocumentVersionDto;
  onChange: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const [format, setFormat] = useState<RenderFormat>('DOCX');
  const [busy, setBusy] = useState<null | 'approve' | 'render' | 'download'>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(version.fileKey !== null);

  const notApprovable =
    version.verificationStatus !== 'VERIFIED' || version.unverifiedClaimCount > 0;

  async function onApprove() {
    setError(null);
    setMessage(null);
    setBusy('approve');
    try {
      await api.approveDocumentVersion(version.id);
      setMessage(t('documents.actions.approvedMsg'));
      await onChange();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(
          err.code === 'DOCUMENT_NOT_VERIFIED' ? t('documents.actions.notVerified') : err.message,
        );
      } else {
        setError(t('documents.actions.approveFail'));
      }
    } finally {
      setBusy(null);
    }
  }

  async function onRender() {
    setError(null);
    setMessage(null);
    setBusy('render');
    try {
      const result = await api.renderDocumentVersion(version.id, { format });
      setRendered(true);
      setMessage(
        t('documents.actions.rendered', { format: result.format }) +
          (result.reviewRequired ? t('documents.actions.reviewSuffix') : ''),
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : t('documents.actions.renderFail'));
    } finally {
      setBusy(null);
    }
  }

  async function onDownload() {
    setError(null);
    setMessage(null);
    setBusy('download');
    try {
      const result = await api.downloadDocumentVersion(version.id);
      window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'DOCUMENT_NOT_RENDERED') {
        setError(t('documents.actions.notRendered'));
      } else {
        setError(err instanceof ApiClientError ? err.message : t('documents.actions.downloadFail'));
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {notApprovable && version.status !== 'APPROVED' && (
        <p data-testid="approve-warning" className="muted-note">
          {t('documents.actions.warning')}
        </p>
      )}

      <Field id="render-format" label={t('documents.version.format')}>
        <Select
          id="render-format"
          value={format}
          onChange={(e) => setFormat(e.target.value as RenderFormat)}
        >
          {RENDER_FORMATS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Select>
      </Field>

      <div className="card-actions">
        <Button
          onClick={onApprove}
          loading={busy === 'approve'}
          disabled={busy !== null || version.status === 'APPROVED'}
        >
          {version.status === 'APPROVED'
            ? t('documents.version.approved')
            : t('documents.version.approve')}
        </Button>
        <Button
          variant="secondary"
          onClick={onRender}
          loading={busy === 'render'}
          disabled={busy !== null}
        >
          {busy === 'render' ? t('documents.version.rendering') : t('documents.version.render')}
        </Button>
        <Button
          variant="secondary"
          onClick={onDownload}
          loading={busy === 'download'}
          disabled={busy !== null || !rendered}
        >
          {busy === 'download'
            ? t('documents.version.downloading')
            : t('documents.version.download')}
        </Button>
      </div>
    </div>
  );
}
