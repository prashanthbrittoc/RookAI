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
  
  async function status(userId, { pending = 0 } = {}) {
    const events = await usage.userFreshSince(userId, new Date(now() - WEEK));
    const used = events.length;
    const remaining = Math.max(0, weeklyLimit - used - pending);
    // A reset date exists only when COMPLETED analyses fill the quota; otherwise it frees up as jobs finish
    const resetsAt = remaining === 0 && used >= weeklyLimit
      ? new Date(events[used - weeklyLimit].createdAt.getTime() + WEEK) : null;
    return { limit: weeklyLimit, used, pending, remaining, resetsAt };
  }

  async function guard({ userId, pending = 0, globalPending = 0 }) {
    if (!userId) return;
    const s = await status(userId, { pending });
    if (s.remaining === 0) {
      throw new HttpError(429, 'QUOTA_EXCEEDED',
        s.resetsAt ? `You have used all ${s.limit} free analyses this week` : 'Your remaining analyses are already in progress',
        { limit: s.limit, resetsAt: s.resetsAt?.toISOString() ?? null, pending });
    }
    if ((await usage.globalFreshCount(new Date(now() - DAY))) + globalPending >= globalDailyLimit) {
      throw new HttpError(503, 'SERVICE_BUSY', 'Daily analysis capacity reached, please try again tomorrow');
    }
  }

  return { status, guard };
}