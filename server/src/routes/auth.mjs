/*
Auth routes (signup and login).
POST /signup checks the email and password with Zod, creates the account,
sets the login cookie with a signed token and returns the new user (201).
POST /login checks the input, verifies the email and password,
sets the login cookie and returns the user.
Invalid input becomes a 400 error through the error handler.
The actual signup and login logic lives in the auth service, which is passed in.
*/

import { Router } from 'express';
import { asyncHandler } from '../utils/http-error.mjs';
import { signupSchema, loginSchema } from '../validation/auth.mjs';
import { signToken } from '../auth/tokens.mjs';
import { COOKIE_NAME, cookieOptions } from '../auth/cookie.mjs';
import { requireAuth } from '../middleware/require-auth.mjs'
import { clearAuthCookie } from '../auth/cookie.mjs';

export function createAuthRouter({ auth, limiters }) {
  const r = Router();

  r.post('/signup', limiters.signup, asyncHandler(async (req, res) => {
    const input = signupSchema.parse(req.body);   // throws ZodError -> 400
    const user = await auth.signup(input);
    res.cookie(COOKIE_NAME, signToken(user.id), cookieOptions());
    res.status(201).json({ user });
  }));

  r.post('/login', limiters.login, asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const user = await auth.login(input);
    res.cookie(COOKIE_NAME, signToken(user.id), cookieOptions());
    res.json({ user });
  }));

  r.get('/me', requireAuth, asyncHandler(async (req, res) => {
    res.json({ user: await auth.me(req.user.id) });
  }));

  r.post('/logout', (req, res) => {
    clearAuthCookie(res);
    res.json({ ok: true });
  });

  return r;
}