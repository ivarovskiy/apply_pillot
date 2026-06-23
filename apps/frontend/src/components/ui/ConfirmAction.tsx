import { type ReactNode, useState } from 'react';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { Button, type ButtonVariant } from './Button';
import { ConfirmDialog } from './Dialog';
import { useToast } from './Toast';

/**
 * A trigger button that opens an accessible ConfirmDialog (replacing the native
 * window.confirm) and, on confirmation, runs the action and shows toast feedback.
 */
export function ConfirmAction({
  children,
  message,
  onConfirm,
  successToast,
  confirmLabel,
  variant = 'danger',
  className,
}: {
  children: ReactNode;
  message: string;
  onConfirm: () => void | Promise<void>;
  successToast?: string;
  confirmLabel?: string;
  variant?: ButtonVariant;
  className?: string;
}) {
  const { t } = useI18n();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setOpen(false);
    setBusy(true);
    try {
      await onConfirm();
      if (successToast) notify(successToast, 'ok');
    } catch {
      notify(t('toast.failed'), 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant={variant} className={className} loading={busy} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        title={t('confirm.title')}
        message={message}
        confirmLabel={confirmLabel}
        onConfirm={handleConfirm}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
