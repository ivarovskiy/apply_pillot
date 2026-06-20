import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';

/** Gate for auth pages: already-authenticated users are sent to the app shell. */
export function PublicOnlyRoute() {
  const { status } = useAuth();
  if (status === 'loading') return <p role="status">Loading…</p>;
  if (status === 'authenticated') return <Navigate to="/app" replace />;
  return <Outlet />;
}
