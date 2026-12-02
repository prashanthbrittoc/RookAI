/*
Free-plan quota service.
status works out a user's weekly usage over a rolling 7-day window: the limit (5),
how many fresh, fully successful analyses they've used, how many are left, and when the
next slot frees up (when enough old analyses pass 7 days to get back under the limit).
guard runs before an analysis. It throws 429 QUOTA_EXCEEDED if the user has no analyses left
this week, and 503 SERVICE_BUSY if more than 100 fresh analyses ran across all users in the
last 24 hours, as a safety limit on daily API spending.
Requests without a user (scripts, tests) are not limited.
The clock (now) is passed in, so tests can move time forward without waiting.
*/

import { HttpError } from '../utils/http-error.mjs';

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

export function createQuotaService({ usage, now = () => Date.now(), weeklyLimit = 5, globalDailyLimit = 100 }) {
  async function status(userId) {
    const events = await usage.userFreshSince(userId, new Date(now() - WEEK));
    const used = events.length;
    const remaining = Math.max(0, weeklyLimit - used);
    // A slot frees when enough old analyses leave the window to get back under the limit
    const resetsAt = remaining === 0 ? new Date(events[used - weeklyLimit].createdAt.getTime() + WEEK) : null;
    return { limit: weeklyLimit, used, remaining, resetsAt };
  }

  async function guard({ userId }) {
    if (!userId) return;   // scripts and tests without a user are not limited
    const s = await status(userId);
    if (s.remaining === 0) {
      throw new HttpError(429, 'QUOTA_EXCEEDED',
        `You have used all ${s.limit} free analyses this week`, { limit: s.limit, resetsAt: s.resetsAt.toISOString() });
    }
    if ((await usage.globalFreshCount(new Date(now() - DAY))) >= globalDailyLimit) {
      throw new HttpError(503, 'SERVICE_BUSY', 'Daily analysis capacity reached, please try again tomorrow');
    }
  }

  return { status, guard };
}