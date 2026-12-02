/*
Usage queries for the free-plan cap and the cost safety limit.
userFreshSince returns the dates of a user's fresh (non-cached), fully successful analyses
since a given date, oldest first. Used to count how many free analyses they've used this week,
and to work out when the oldest one drops out of the window so the next slot frees up.
Cached and failed analyses don't count against the user.
globalFreshCount counts every fresh analysis by anyone since a given date, failed or not,
because every fresh run costs money. Used as an overall spending safety limit.
*/

import { UsageEvent } from './models/UsageEvent.mjs';

export const mongoUsageStore = {
  // A user's complete fresh analyses since `since`, oldest first (only the dates are needed)
  async userFreshSince(userId, since) {
    return UsageEvent.find({ userId, cached: false, failures: 0, createdAt: { $gte: since } })
      .sort({ createdAt: 1 }).select('createdAt').lean();
  },
  // Every fresh run by anyone, failed or not: this is what costs money
  async globalFreshCount(since) {
    return UsageEvent.countDocuments({ cached: false, createdAt: { $gte: since } });
  },
};