import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';
import { Icon, type IconName, LanguageToggle, ThemeToggle } from './ui';

export function AppLayout() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [navOpen, setNavOpen] = useState(false);

  async function onLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  const links: Array<[string, string, IconName]> = [
    ['/app/overview', t('nav.overview'), 'overview'],
    ['/app/profile', t('nav.profile'), 'profile'],
    ['/app/resumes', t('nav.resumes'), 'resumes'],
    ['/app/vacancies', t('nav.vacancies'), 'vacancies'],
    ['/app/matches', t('nav.matches'), 'matches'],
    ['/app/documents', t('nav.documents'), 'documents'],
    ['/app/applications', t('nav.applications'), 'applications'],
  ];

  return (
    <div className={`cockpit${navOpen ? ' nav-open' : ''}`}>
      <a className="skip-link" href="#main-content">
        {t('shell.skip')}
      </a>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark" aria-hidden="true">
            AP
          </span>
          <span className="brand-name">{t('common.appName')}</span>
        </div>
        <p className="sidebar-tag">{t('shell.tagline')}</p>
        <nav aria-label={t('shell.nav')}>
          <ul>
            {links.map(([to, label, icon]) => (
              <li key={to}>
                <NavLink to={to} onClick={() => setNavOpen(false)}>
                  <span className="nav-icon" aria-hidden="true">
                    <Icon name={icon} />
                  </span>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <div className="sidebar-controls">
            <LanguageToggle />
            <ThemeToggle />
          </div>
          {user && (
            <div className="sidebar-user">
              <span className="user-avatar" aria-hidden="true">
                {user.email.slice(0, 1).toUpperCase()}
              </span>
              <span data-testid="current-user-email" className="user-email">
                {user.email}
              </span>
            </div>
          )}
          <button type="button" className="ghost block" onClick={onLogout}>
            {t('common.logout')}
          </button>
        </div>
      </aside>

      <div className="cockpit-main">
        <header className="topbar">
          <button
            type="button"
            className="ghost nav-toggle"
            aria-label={t('shell.menu')}
            aria-expanded={navOpen}
            onClick={() => setNavOpen((v) => !v)}
          >
            ☰
          </button>
          <span className="topbar-brand">{t('common.appName')}</span>
        </header>
        <main id="main-content" className="workspace" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      {navOpen && (
        <button
          type="button"
          className="nav-scrim"
          aria-label={t('shell.menu')}
          onClick={() => setNavOpen(false)}
        />
      )}
    </div>
  );
}
