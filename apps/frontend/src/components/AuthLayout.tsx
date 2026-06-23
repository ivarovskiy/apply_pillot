import type { ReactNode } from 'react';
import { useI18n } from '../lib/i18n/I18nProvider';
import { LanguageToggle } from './ui/LanguageToggle';
import { ThemeToggle } from './ui/ThemeToggle';

/**
 * Split auth experience: a brand/value-proposition aside (with the honest
 * "we never fabricate" trust statement) beside a focused auth card. The aside
 * collapses on small screens so the form stays primary.
 */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="auth-split">
      <aside className="auth-aside">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            AP
          </span>
          <span className="brand-name">{t('common.appName')}</span>
        </div>
        <h1 className="auth-value">{t('auth.value.title')}</h1>
        <p className="auth-tagline">{t('auth.tagline')}</p>
        <ul className="auth-points">
          <li>{t('auth.point.match')}</li>
          <li>{t('auth.point.documents')}</li>
          <li>{t('auth.point.track')}</li>
        </ul>
        <p className="auth-trust" data-testid="auth-trust">
          {t('auth.trust')}
        </p>
      </aside>

      <div className="auth-main">
        <div className="auth-card">
          <div className="auth-brand auth-brand-compact">
            <span className="brand-mark" aria-hidden="true">
              AP
            </span>
            <span className="brand-name">{t('common.appName')}</span>
          </div>
          <h2>{title}</h2>
          {children}
          <div className="auth-toolbar">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </div>
    </main>
  );
}
