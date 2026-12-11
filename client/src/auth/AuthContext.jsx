/*
Auth context (frontend login state for the whole app).
AuthProvider wraps the app and keeps track of who is logged in.
On page load it asks the server who the user is (/auth/me). loading stays true until
that answer arrives, so the app can show a spinner instead of flashing the login page.
If the user leaves before it finishes, the request is cancelled and nothing is updated.
It registers a handler with the API helper so that any 401 anywhere logs the user out
of the app (there's no token refresh, so a 401 means the session is over).
login and signup call the server and store the returned user.
logout calls the server and always clears the user, even if the request fails.
The shared value is memoised so components only re-render when it actually changes.
useAuth is the hook components use to read user, loading, login, signup and logout.
It throws a clear error if used outside AuthProvider.
*/

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);   // true until the first /auth/me answer

  useEffect(() => {
    const ctrl = new AbortController();
    authApi.me(ctrl.signal)
      .then(setUser)
      .catch((e) => { if (e.name !== 'AbortError') setUser(null); })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, []);

  // Single-token auth has no silent refresh: if any call returns 401, the session is over.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (email, password) => setUser(await authApi.login(email, password)), []);
  const signup = useCallback(async (email, password) => setUser(await authApi.signup(email, password)), []);
  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { setUser(null); }
  }, []);

  const value = useMemo(() => ({ user, loading, login, signup, logout }), [user, loading, login, signup, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}