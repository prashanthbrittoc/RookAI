/*
Rate limit settings.
Sets how many requests are allowed in each time window, to stop abuse and runaway costs:
login: 10 failed attempts per 15 minutes (successful logins don't count), to slow down password guessing;
signup: 5 accounts per hour, to stop mass fake signups;
games: 30 game-list requests per minute per user, to protect the Chess.com rate limit;
analyze: 5 analyses per minute per user, to limit Stockfish and Claude costs.
The weekly free-plan cap on analyses is separate.
*/

const min = 60_000;
export const DEFAULT_LIMITS = {
  login:   { windowMs: 15 * min, limit: 10 },   // failed attempts only (successful logins don't count)
  signup:  { windowMs: 60 * min, limit: 5 },
  games:   { windowMs: min,      limit: 30 },   // per user
  analyze: { windowMs: min,      limit: 5 },    // per user; the weekly free-tier cap comes tomorrow
  jobs:    { windowMs: min,      limit: 120}
};