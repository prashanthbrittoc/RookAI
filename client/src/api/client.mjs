/*
API helper (frontend). The only place in the React app that calls fetch.
Every request goes to the backend (VITE_API_BASE, or /api by default) and sends the
login cookie (credentials: 'include'). Bodies are sent as JSON, and responses are read as JSON.
Every failure is turned into one ApiError with a status, code, message and details,
so components handle errors the same way everywhere:
can't reach the server → status 0, code NETWORK;
backend error → the backend's own code and message (or a generic one if missing).
A cancelled request (AbortError) is passed through unchanged, so components can ignore it.
If any non-auth request gets a 401 (session expired), it calls the handler set by
AuthProvider, which logs the user out of the app.
Auth routes are left out, so a wrong password or "not logged in yet" on page load doesn't trigger it.
*/

const BASE = import.meta.env.VITE_API_BASE || '/api';

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onUnauthorized = null;   // set by AuthProvider: an expired session anywhere logs the user out
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function api(path, { method = 'GET', body, signal } = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error;
    if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized?.();
    throw new ApiError(res.status, err?.code ?? 'UNKNOWN', err?.message ?? 'Something went wrong.', err?.details);
  }
  return data;
}