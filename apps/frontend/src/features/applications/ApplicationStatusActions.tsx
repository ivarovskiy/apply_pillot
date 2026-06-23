import { useEffect, useState } from 'react';
import type { ApplicationDto, ApplicationStatus } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Input, Select, useToast } from '../../components/ui';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { allowedNextStatuses, statusErrorMessage } from './application-utils';

export function ApplicationStatusActions({
  application,
  onChanged,
}: {
  application: ApplicationDto;
  onChanged: () => void | Promise<void>;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const { notify } = useToast();
  const allowed = allowedNextStatuses(application.currentStatus);
  const [status, setStatus] = useState<ApplicationStatus | ''>(allowed[0] ?? '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // The detail panel is reused (not remounted) across status changes, so the
  // select must re-default whenever the current status — and thus the allowed
  // next statuses — changes. Otherwise a stale value (e.g. the previous status)
  // would be submitted, producing an invalid same-state transition.
  useEffect(() => {
    setStatus(allowedNextStatuses(application.currentStatus)[0] ?? '');
  }, [application.currentStatus]);

  async function onUpdate() {
    if (!status) return;
    setError(null);
    setSaving(true);
    try {
      await api.updateApplicationStatus(application.id, {
        status,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setNote('');
      notify(t('toast.statusUpdated'), 'ok');
      await onChanged();
    } catch (err) {
      if (err instanceof ApiClientError) setError(statusErrorMessage(t, err.code, err.message));
      else setError(t('common.loadError'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="status-actions">
      <h4>{t('applications.status.title')}</h4>
      <p className="muted-note">{t('applications.submitNote')}</p>
      {error && <p role="alert">{error}</p>}
      {allowed.length === 0 ? (
        <p>{t('applications.status.none')}</p>
      ) : (
        <div className="inline-form">
          <label htmlFor="next-status">{t('applications.status.next')}</label>
          <Select
            id="next-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
          >
            {allowed.map((s) => (
              <option key={s} value={s}>
                {enumLabel(t, 'applicationStatus', s)}
              </option>
            ))}
          </Select>
          <label htmlFor="status-note">{t('applications.status.note')}</label>
          <Input id="status-note" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button onClick={onUpdate} loading={saving}>
            {saving ? t('common.saving') : t('applications.status.update')}
          </Button>
        </div>
      )}
    </div>
  );
}
