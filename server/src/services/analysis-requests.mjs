/*
Analysis request handler (decides what happens when a user asks to analyse a game).
Builds the cache key first, so a bad PGN is rejected before any database or Redis calls.
1. Cache hit: returns the saved analysis straight away, free, and logs the money saved.
   If the cache lookup itself fails, it carries on as if there were no hit.
2. The same game is already queued or running (maybe for another user): joins that job
   instead of paying twice, and returns "queued" or "running".
   If an old job for this game finished without a cached result (partial or failed),
   it's removed so a fresh one can start.
3. New work: checks the quota, counting the user's own queued and running jobs too
   (so fast repeated clicks can't go over the limit), then adds the job to the queue
   with the cache key as its ID and returns "queued".
The frontend then checks the job status using the returned id.
*/

import { analysisKeyFor, DEFAULT_DEPTH } from './analysis-service.mjs';
import { DEFAULT_MODEL, PROMPT_VERSION } from '../llm/explain.mjs';

const FINISHED = new Set(['completed', 'failed', 'unknown']);

export function createAnalysisRequests({ store, queue, guard, recordEvent }) {
  async function record(evt) {
    try { await recordEvent?.(evt); } catch (e) { console.error('usage event failed:', e.message); }
  }

  async function request({ pgn, color, level = 'beginner', userId, depth = DEFAULT_DEPTH, model = DEFAULT_MODEL }) {
    const started = Date.now();
    const { key } = analysisKeyFor({ pgn, color, level, depth, model });   // throws 422 for a bad PGN, before any I/O

    // 1. Already analyzed: instant and free. The cache fails open (it's an optimization).
    let hit = null;
    try { hit = await store.find(key); } catch (e) { console.error('cache lookup failed:', e.message); }
    if (hit) {
      await record({ cacheKey: key, cached: true, model, level, promptVersion: PROMPT_VERSION,
                     savedUsd: hit.costUsd ?? 0, durationMs: Date.now() - started, userId });
      return { status: 'done', id: key, analysis: hit };
    }

    // 2. This exact game is already being analyzed (maybe for another user): join it, at no extra cost
    const existing = await queue.getJob(key);
    if (existing) {
      const state = await existing.getState();
      if (!FINISHED.has(state)) return { status: state === 'active' ? 'running' : 'queued', id: key };
      await existing.remove();   // finished earlier but nothing was cached (partial or failed): start fresh
    }

    // 3. New work: the quota counts jobs already queued, then enqueue
    const live = await queue.getJobs(['waiting', 'active', 'delayed'], 0, 200);
    await guard?.({
      userId,
      pending: live.filter((j) => j.data?.userId === userId).length,
      globalPending: live.length,
    });
    await queue.add('analyze', { pgn, color, level, depth, model, userId }, { jobId: key });
    return { status: 'queued', id: key };
  }

  return { request };
}