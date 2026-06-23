import { Navigate, Outlet } from 'react-router-dom';
import { LoadingBlock } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';

/** Gate for auth pages: already-authenticated users are sent to the app shell. */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  const { t } = useI18n();
  if (status === 'loading') return <LoadingBlock label={t('common.loading')} />;
  if (status === 'authenticated') return <Navigate to="/app" replace />;
  return <Outlet />;
}
