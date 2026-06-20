import { type EnumKind, enumLabel, enumTone } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

/**
 * A coloured pill showing a localized label for a backend enum value.
 * The raw enum is never rendered to the user.
 */
export function StatusBadge({ kind, value }: { kind: EnumKind; value: string }) {
  const { t } = useI18n();
  return (
    <span className={`badge badge-${enumTone(value)}`} data-testid="status-badge">
      {enumLabel(t, kind, value)}
    </span>
  );
}
