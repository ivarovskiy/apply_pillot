import { type Theme, useTheme } from '../../lib/theme/ThemeProvider';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  return (
    <label className="toolbar-control">
      <span className="visually-hidden">{t('common.theme')}</span>
      <select
        aria-label={t('common.theme')}
        value={theme}
        onChange={(e) => setTheme(e.target.value as Theme)}
      >
        <option value="light">{t('theme.light')}</option>
        <option value="dark">{t('theme.dark')}</option>
        <option value="system">{t('theme.system')}</option>
      </select>
    </label>
  );
}
