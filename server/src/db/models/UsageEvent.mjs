/*
UsageEvent database model (MongoDB / Mongoose).
Logs one record each time an analysis is requested, whether it was a cache hit or a fresh run.
Stores the model, level, prompt version, tokens used, actual cost, money saved by the cache,
time taken and how many explanations failed. Records are never updated, only created,
and are indexed by date so the usage report script can quickly total spending per day.
*/

import mongoose from 'mongoose';

const UsageEventSchema = new mongoose.Schema(
  {
    userId: { type: String, index: true },
    cacheKey: String,
    cached: { type: Boolean, required: true },
    model: String,
    level: String,
    promptVersion: String,
    inputTokens: { type: Number, default: 0 },
    outputTokens: { type: Number, default: 0 },
    costUsd: { type: Number, default: 0 },   // what this request actually cost
    savedUsd: { type: Number, default: 0 },  // on a hit: what the original run cost, i.e. money NOT spent
    durationMs: Number,
    failures: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
UsageEventSchema.index({ createdAt: 1 });
UsageEventSchema.index({ userId: 1, createdAt: -1 });
UsageEventSchema.index({ cached: 1, createdAt: 1 });

export const UsageEvent = mongoose.model('UsageEvent', UsageEventSchema);