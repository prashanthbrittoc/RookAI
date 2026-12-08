/*
Main analysis service: get a game's analysis, from the cache or fresh.
Checks the input first (PGN present and under 20,000 characters, colour "w" or "b", known level).
Builds a cache key from the game, colour, depth, level, model and prompt version.
If the same request is already running, it waits for that one instead of paying twice.
Cache hit: returns the saved analysis and logs a usage event with the money saved.
Cache miss: runs Stockfish, asks Claude to explain the top mistakes, logs the tokens and cost,
and saves the result, but only if every explanation succeeded, so a partial result is never cached.
If the cache lookup, the cache save or the usage logging fails, the user still gets their result.
The database, engine and explainer are passed in (deps), so tests can swap them for fakes.
*/

import { gameHash, cacheKey, ANALYSIS_VERSION } from './cache-key.mjs';
import { PROMPT_VERSION, DEFAULT_MODEL } from '../llm/explain.mjs';
import { LEVEL_GUIDE } from '../llm/level.mjs';
import { HttpError } from '../utils/http-error.mjs';

const colors = ['w','b']
const max_pgn_chars = 20_000

export const DEFAULT_DEPTH = 10;
const inFlight = new Map(); // requests running right now, by cache key

async function record(deps, evt) {
  try { await deps.recordEvent?.(evt); }
  catch (e) { console.log('usage event failed:', e.message); } // never break a request for bookkeeping
}

export function analysisKeyFor({ pgn, color, level = 'beginner', depth = DEFAULT_DEPTH, model = DEFAULT_MODEL }) {
  if (typeof pgn !== 'string' || !pgn.trim()) throw new HttpError(422, 'GAME_NOT_ANALYZABLE', 'Invalid PGN');
  if (pgn.length > max_pgn_chars) throw new Error('PGN too large');
  if (!colors.includes(color)) throw new Error('color must be "w" or "b"');
  if (!(level in LEVEL_GUIDE)) throw new Error(`unknown level: ${level}`);

  const gh = gameHash(pgn);
  return { key: cacheKey({ gameHash: gh, color, depth, level, model, promptVersion: PROMPT_VERSION }), gameHash: gh };
}

export async function getOrCreateAnalysis(
  { pgn, color, level = 'beginner', depth = DEFAULT_DEPTH, model = DEFAULT_MODEL, userId, onProgress },
    deps
  ) {
  const { store, analyze, explain } = deps;
  const { key, gameHash: gh } = analysisKeyFor({ pgn, color, level, depth, model });

  const progress = (p) => { try { onProgress?.(p); } catch {} };

  // An identical request is already running: wait for it instead of paying twice
  if (inFlight.has(key)) return inFlight.get(key);

  const job = (async () => {
    
    const started = Date.now()

    // The cache is an optimization: if it is down, carry on as a miss
    try {
      const hit = await store.find(key);
      if (hit) {
        await record(deps, {
          cacheKey: key, cached: true, model, level, promptVersion: PROMPT_VERSION, userId,
          costUsd: 0,                      
          savedUsd: hit.costUsd ?? 0,
          durationMs: Date.now() - started,
        });
        return { cached: true, analysis: hit, failures: [] };
      };
    } catch (e) {
      console.log('cache lookup failed:', e.message);
    }

    await deps.guard?.({ userId });

    const { moves, topMistakes } = await analyze(pgn, { depth, color, onProgress: progress });
    progress?.({ stage: 'explaining', done: 0, total: topMistakes.length });
    const exp = await explain(topMistakes, { level, model });

    await record(deps, {
      cached: false,     
      model,   
      userId,             
      inputTokens: exp.usage.input_tokens,
      outputTokens: exp.usage.output_tokens,
      costUsd: exp.costUsd ?? 0,         // what we actually paid
      durationMs: Date.now() - started,
    });

    const doc = {
      cacheKey: key, gameHash: gh, color, depth, level, model,
      promptVersion: PROMPT_VERSION, analysisVersion: ANALYSIS_VERSION,
      moves: moves.map(({ ply, moveNumber, color, played, beforeCp, afterCp, loss }) =>
        ({ ply, moveNumber, color, played, beforeCp, afterCp, loss })),
      mistakes: topMistakes.map(({ ply, fenBefore, playedUci, bestUci, loss, label }) =>
        ({ ply, fenBefore, playedUci, bestUci, loss, label })),
      items: exp.items, usage: exp.usage, costUsd: exp.costUsd,
    };

    // Only cache complete results. A partial result would be served as final forever.
    if (exp.failures.length === 0) {
      try {
        await store.save(doc);
      } catch (e) {
        console.log('cache save failed:', e.message); // the user still gets their result
      }
    }
    return { cached: false, analysis: doc, failures: exp.failures };
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, job);
  return job;
}