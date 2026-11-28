/*
Origin check middleware (CSRF protection).
In production the login cookie uses sameSite "none", so the browser sends it with requests
from any website. That means a malicious site could make a logged-in user's browser
send a POST to RookAI without them knowing.
This middleware blocks that: for requests that change data (POST, PUT, PATCH, DELETE),
the Origin header must be one of the allowed frontend URLs, or the request gets a 403.
Safe requests (GET) are always let through.
Requests with no Origin header are allowed, because browsers always send one on
cross-site POSTs, so a missing Origin means curl, tests or another server.
parseOrigins turns a comma-separated list from .env
(e.g. "https://rookai.vercel.app,http://localhost:5173") into an array.
*/

import { HttpError } from '../utils/http-error.mjs';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const parseOrigins = (s = '') => s.split(',').map((x) => x.trim()).filter(Boolean);

export function originCheck(allowed) {
  return (req, res, next) => {
    if (!UNSAFE.has(req.method)) return next();
    const origin = req.get('origin');
    if (!origin || allowed.includes(origin)) return next(); // no Origin = not a browser cross-site request (curl, tests, server-to-server)
    next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin not allowed'));
  };
}