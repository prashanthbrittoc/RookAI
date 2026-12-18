/*
Server entry point (starts the RookAI API).
Checks that MONGODB_URI and JWT_SECRET are set, and that JWT_SECRET is at least 32 characters
so login tokens can't be easily forged.
Connects to MongoDB and makes sure the unique email index exists before accepting signups.
Builds the app with the real database-backed auth service and starts listening on PORT
(Railway sets this automatically, 3000 locally).
*/

import { requireEnv } from './config/env.mjs';
import { connectDb, disconnectDb } from './db/connect.mjs';
import { User } from './db/models/User.mjs';
import { mongoUserStore } from './db/user-store.mjs';
import { createAuthService } from './services/auth-service.mjs';
import { createApp } from './app.mjs';
import { createChessComClient } from './services/chesscom.mjs';
import { getOrCreateAnalysis } from './services/analysis-service.mjs';
import { createAnalysisDeps } from './services/analysis-deps.mjs';
import { mongoStore } from './db/analysis-store.mjs';
import { GameAnalysis } from './db/models/GameAnalysis.mjs';
import { UsageEvent } from './db/models/UsageEvent.mjs';
import { mongoUsageStore } from './db/usage-store.mjs';
import { createQuotaService } from './services/quota-service.mjs';
import { createEngine } from './engine/create-engine.mjs';
import { createRedisConnection } from './queue/connection.mjs';
import { createAnalysisQueue, createAnalysisWorker } from './queue/analysis-queue.mjs';
import { createAnalysisRequests } from './services/analysis-requests.mjs';
import { recordUsageEvent } from './db/analysis-store.mjs';
import { createJobStatus } from './services/job-status.mjs';
import "dotenv/config"

requireEnv('MONGODB_URI', 'JWT_SECRET', 'ANTHROPIC_API_KEY');
if (process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');

async function checkEngine() {
  const engine = await createEngine();
  try {
    const r = await engine.evaluate('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 8);
    console.log('Stockfish OK, best move', r.bestMove);
  } finally {
    engine.quit();
  }
}

await connectDb();
await checkEngine();
await User.init(); // make sure the unique email index exists
await GameAnalysis.init()
await UsageEvent.init(); 

const quota = createQuotaService({
  usage: mongoUsageStore,
  weeklyLimit: Number(process.env.FREE_WEEKLY_LIMIT || 5),
  globalDailyLimit: Number(process.env.GLOBAL_DAILY_LIMIT || 100),
});

if (process.env.NODE_ENV === 'production') requireEnv('REDIS_URL');

const connection = createRedisConnection();
await connection.ping();                       // fail fast if Redis is unreachable
const queue = createAnalysisQueue(connection);

const baseDeps = createAnalysisDeps();         // NOTE: no guard here, the worker never checks quota
const analyses = {
  request: createAnalysisRequests({ store: mongoStore, queue, guard: quota.guard, recordEvent: recordUsageEvent }).request,
  find: (key) => mongoStore.find(key),
  jobStatus: createJobStatus({ store: mongoStore, queue }).get
};

const worker = process.env.RUN_WORKER === 'false' ? null : createAnalysisWorker({ connection, deps: baseDeps });

const app = createApp({ auth: createAuthService({ users: mongoUserStore }), chesscom: createChessComClient(), analyses, quota });
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`RookAI API on http://localhost:${port}`));

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    try {
      await worker?.close();      // let the running analysis finish
      await queue.close();
      await connection.quit();
      await disconnectDb();       // last: the worker may still be saving to MongoDB
      process.exit(0);
    } catch (e) {
      console.error('shutdown error:', e.message);
      process.exit(1);
    }
  });
  setTimeout(() => process.exit(1), 60_000).unref();   // was 10_000; see below
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));