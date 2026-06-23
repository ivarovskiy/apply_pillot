import { Navigate, Outlet } from 'react-router-dom';
import { LoadingBlock } from '../components/ui';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n/I18nProvider';

/** Gate for authenticated areas: unauthenticated users are redirected to /login. */
export function ProtectedRoute() {
  const { status } = useAuth();
  const { t } = useI18n();
  if (status === 'loading') return <LoadingBlock label={t('common.loading')} />;
  if (status === 'unauthenticated') return <Navigate to="/login" replace />;
  return <Outlet />;
}
