import { type Locale } from '../../lib/i18n/dictionaries';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function LanguageToggle() {
  const { locale, setLocale, t } = useI18n();
  return (
    <label className="toolbar-control">
      <span className="visually-hidden">{t('common.language')}</span>
      <select
        aria-label={t('common.language')}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
      >
        <option value="uk">{t('lang.uk')}</option>
        <option value="en">{t('lang.en')}</option>
      </select>
    </label>
  );
}
