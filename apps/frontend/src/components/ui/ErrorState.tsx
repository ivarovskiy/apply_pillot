import { useI18n } from '../../lib/i18n/I18nProvider';
import { Button } from './Button';

/**
 * Standard error surface for an async region. Shows a localized message and an
 * optional retry action. Uses role="alert" so the failure is announced.
 */
export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="error-state" role="alert">
      <p className="error-state-message">{message ?? t('error.loadFailed')}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}
