/*
End-to-end analysis test script (dev tool).
Runs one PGN through the full pipeline: cache check in MongoDB → Stockfish → Claude explanations → save.
Prints whether it was a cache hit, how many explanations were made, tokens used and cost.
Usage: node <script>.mjs <pgnFile> <w|b> [level=beginner]
*/

import fs from 'fs';
import { connectDb, disconnectDb } from '../src/db/connect.mjs';
import { GameAnalysis } from '../src/db/models/GameAnalysis.mjs';
import { mongoStore } from '../src/db/analysis-store.mjs';
import { createEngine } from '../src/engine/create-engine.mjs';
import { analyzeGame } from '../src/chess/analyze-game.mjs';
import { explainGame } from '../src/llm/explain-game.mjs';
import { getOrCreateAnalysis } from '../src/services/analysis-service.mjs';
import { requireEnv } from '../src/config/env.mjs';
import { recordUsageEvent } from '../src/db/analysis-store.mjs';
import { mongoUsageStore } from './db/usage-store.mjs';
import { createQuotaService } from './services/quota-service.mjs';

requireEnv('MONGODB_URI','ANTHROPIC_API_KEY')

const [PGN_FILE, COLOR, LEVEL] = process.argv.slice(2);
const pgn = fs.readFileSync(PGN_FILE, 'utf8');

await connectDb();
await GameAnalysis.init();

const quota = createQuotaService({
  usage: mongoUsageStore,
  weeklyLimit: Number(process.env.FREE_WEEKLY_LIMIT || 5),
  globalDailyLimit: Number(process.env.GLOBAL_DAILY_LIMIT || 100),
});

let engine; // created only if we actually need it
const deps = {
  store: mongoStore,
  analyze: async (p, opts) => {
    engine ??= await createEngine();
    return analyzeGame(engine, p, opts);
  },
  explain: explainGame,
  recordEvent: recordUsageEvent,
  guard: quota.guard
};

console.time('total');
const r = await getOrCreateAnalysis({ pgn, color: COLOR, level: LEVEL || 'beginner' }, deps);
console.timeEnd('total');

console.log(r.cached ? 'CACHE HIT' : 'CACHE MISS');
console.log('explanations:', r.analysis.items.length, '| failures:', r.failures.length);

if (r.cached) {
  console.log(`tokens: 0 in / 0 out | cost: $0 (saved $${r.analysis.costUsd})`);
} else {
  console.log(`tokens:`, r.analysis.usage, `| cost: $${r.analysis.costUsd}`);
}

engine?.quit();
await disconnectDb();