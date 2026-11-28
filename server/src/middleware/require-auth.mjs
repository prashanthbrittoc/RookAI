/*
Login check middleware.
requireAuth goes in front of any route that needs a logged-in user.
It reads the login token from the cookie. If there's no cookie, the request is stopped
with 401 "Please log in". If the token is invalid, tampered with or expired, it's stopped
with 401 "Session expired, please log in again".
If the token is valid, it puts the user's ID on req.user.id and lets the request continue,
so the route knows who is asking.
*/

import { COOKIE_NAME } from '../auth/cookie.mjs';
import { verifyToken } from '../auth/tokens.mjs';
import { HttpError } from '../utils/http-error.mjs';

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new HttpError(401, 'UNAUTHENTICATED', 'Please log in'));
  try {
    req.user = { id: verifyToken(token).sub }; // invalid, tampered or expired tokens all throw
    next();
  } catch {
    next(new HttpError(401, 'UNAUTHENTICATED', 'Session expired, please log in again'));
  }
}