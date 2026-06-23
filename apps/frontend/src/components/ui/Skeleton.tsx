import { useI18n } from '../../lib/i18n/I18nProvider';

/** A single shimmering placeholder block. Decorative (aria-hidden). */
export function Skeleton({
  width,
  height = '1rem',
  radius,
}: {
  width?: string;
  height?: string;
  radius?: string;
}) {
  return (
    <span
      className="skeleton"
      aria-hidden="true"
      style={{ width: width ?? '100%', height, borderRadius: radius }}
    />
  );
}

/**
 * Standard loading placeholder for an async region. Renders skeleton lines and
 * exposes a polite, localized status label to assistive tech.
 */
export function LoadingState({ lines = 3, label }: { lines?: number; label?: string }) {
  const { t } = useI18n();
  const text = label ?? t('common.loading');
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <span className="visually-hidden">{text}</span>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '60%' : '100%'} />
      ))}
    </div>
  );
}
