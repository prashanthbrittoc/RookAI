/*
Analysis dependencies for the live server.
Builds the deps object the analysis service needs: the MongoDB cache store,
the Claude explainer, the usage logger, and an analyze function that runs Stockfish.
Each analysis starts its own fresh Stockfish engine and always shuts it down afterwards
(even if the analysis fails), so different users' games can never get mixed up.
A limiter allows at most 2 analyses at once (changeable with maxConcurrent),
so the server's CPU isn't overloaded. Extra requests wait in a queue.
*/

import { createEngine } from '../engine/create-engine.mjs';
import { analyzeGame } from '../chess/analyze-game.mjs';
import { explainGame } from '../llm/explain-game.mjs';
import { mongoStore, recordUsageEvent } from '../db/analysis-store.mjs';
import { createLimiter } from '../utils/concurrency.mjs';

const ANALYSIS_TIMEOUT_MS = Number(process.env.ANALYSIS_TIMEOUT_MS || 180_000);

export function createAnalysisDeps({ maxConcurrent = 2 } = {}) {
  const limit = createLimiter(maxConcurrent);
  return {
    store: mongoStore,
    analyze: (pgn, opts) =>
      limit(async () => {
        const engine = await createEngine();      // a fresh engine per analysis: no shared state to corrupt
        const timer = setTimeout(() => engine.kill(), ANALYSIS_TIMEOUT_MS);
        try {
          return await analyzeGame(engine, pgn, opts);
        } finally {
          clearTimeout(timer);
          engine.quit();
        }
      }),
    explain: explainGame,
    recordEvent: recordUsageEvent,
  };
}