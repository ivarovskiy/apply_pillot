import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/** Gate for authenticated areas: unauthenticated users are redirected to /login. */
export function ProtectedRoute() {
  const { status } = useAuth();
  if (status === 'loading') return <p role="status">Loading…</p>;
  if (status === 'unauthenticated') return <Navigate to="/login" replace />;
  return <Outlet />;
}
