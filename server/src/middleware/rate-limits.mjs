/*
Rate limiters (express-rate-limit).
Builds one limiter for each limit in the settings file. When a limit is hit, the user gets
a 429 TOO_MANY_REQUESTS error in the same JSON shape as every other error.
Responses include standard RateLimit headers so the frontend can see how many requests are left.
login only counts failed attempts, so a user who logs in correctly is never blocked.
login and signup are counted per IP address, because the user isn't logged in yet.
games and analyze are counted per logged-in user, so they must come after requireAuth
in the route (req.user doesn't exist before that).
*/

import { rateLimit } from 'express-rate-limit';

const tooMany = (req, res) =>
  res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests, please slow down and try again shortly' } });

const base = { standardHeaders: 'draft-7', legacyHeaders: false, handler: tooMany };
const byUser = (req) => `user:${req.user.id}`;   // only usable AFTER requireAuth

export function createRateLimiters(limits) {
  return {
    login: rateLimit({ ...base, ...limits.login, skipSuccessfulRequests: true }),
    signup: rateLimit({ ...base, ...limits.signup }),
    games: rateLimit({ ...base, ...limits.games, keyGenerator: byUser }),
    analyze: rateLimit({ ...base, ...limits.analyze, keyGenerator: byUser }),
    jobs: rateLimit({...base, ...limits.jobs, keyGenerator: byUser})
  };
}