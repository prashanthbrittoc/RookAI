/*
Auth API calls (frontend).
Small functions for each auth endpoint, all going through the shared api helper:
me: asks the server who is logged in (used on page load; can be cancelled with signal);
login and signup: send the email and password, and the server sets the login cookie;
logout: asks the server to clear the login cookie.
me, login and signup return just the user object, whether the server
sends { user } or the user directly.
*/

import { api } from './client';

const unwrap = (d) => d?.user ?? d;   // works whether the server returns { user } or the user itself

export const me = (signal) => api('/auth/me', { signal }).then(unwrap);
export const login = (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }).then(unwrap);
export const signup = (email, password) => api('/auth/signup', { method: 'POST', body: { email, password } }).then(unwrap);
export const logout = () => api('/auth/logout', { method: 'POST' });