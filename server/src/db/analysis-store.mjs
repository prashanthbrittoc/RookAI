/*
Analysis store (database layer for cached analyses).
find looks up a saved analysis by its cacheKey, so a repeat request skips Stockfish and Claude.
save stores a new analysis. If two requests for the same game finish at the same time,
the unique cacheKey index rejects the second save (error code 11000), and that is treated
as fine instead of an error, because the result is already saved.
recordUsageEvent logs one usage record (tokens, cost, cache hit or miss) for the usage report.
*/

import { GameAnalysis } from './models/GameAnalysis.mjs';
import { UsageEvent } from './models/UsageEvent.mjs';

export const recordUsageEvent = (evt) =>UsageEvent.create(evt)

export const mongoStore = {
  async find(cacheKey) {
    return GameAnalysis.findOne({ cacheKey }).lean();
  },
  async save(doc) {
    try {
      await GameAnalysis.create(doc);
      return { saved: true };
    } catch (e) {
      if (e.code === 11000) return { saved: false, duplicate: true }; // someone saved it first: fine
      throw e;
    }
  },
}; 