/*
Auth cookie settings.
Defines the name of the login cookie and the options used when setting it.
The cookie holds the user's login token, can't be read by page JavaScript,
lasts 7 days, and switches to secure cross-site settings in production
because the frontend (Vercel) and backend (Railway) are on different domains.

*/

export const COOKIE_NAME = 'rookai_token';

export function cookieOptions(nodeEnv = process.env.NODE_ENV) {
  const prod = nodeEnv === 'production';
  const sameSite = process.env.COOKIE_SAMESITE || (prod ? 'none' : 'lax');
  return {
    httpOnly: true,
    secure: prod || sameSite === 'none',   // browsers drop SameSite=None cookies that aren't Secure
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function clearAuthCookie(res) {
  const { maxAge, ...opts } = cookieOptions();   // same path/secure/sameSite, or the browser keeps the cookie
  res.clearCookie(COOKIE_NAME, opts);
}