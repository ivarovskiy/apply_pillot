import type { ReactNode } from 'react';
import { useI18n } from '../lib/i18n/I18nProvider';
import { LanguageToggle } from './ui/LanguageToggle';
import { ThemeToggle } from './ui/ThemeToggle';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-mark" aria-hidden="true">
            AP
          </span>
          <span className="brand-name">{t('common.appName')}</span>
        </div>
        <p className="auth-tagline">{t('auth.tagline')}</p>
        <h2>{title}</h2>
        {children}
        <div className="auth-toolbar">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </div>
    </main>
  );
}
