/*
Route guards (frontend).
ProtectedRoute wraps pages that need a logged-in user. While the login check is still
loading it shows a full-screen spinner. If nobody is logged in it redirects to /login,
remembering the page they were trying to open. Otherwise it shows the page (Outlet).
GuestOnly wraps the login and signup pages. If the user is already logged in, it sends them
to the page they originally wanted (or the home page). Otherwise it shows the login or signup form.
Both use replace, so the redirect doesn't add an extra entry to the browser's back button history.
*/

import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Spinner } from '../components/ui';

const Splash = () => <div className="flex min-h-screen items-center justify-center"><Spinner /></div>;

// Logged-out visitors go to /login and are sent back to where they were headed afterwards.
export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

// Logged-in users have no business on /login or /signup.
export function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (user) return <Navigate to={location.state?.from?.pathname ?? '/'} replace />;
  return children;
}