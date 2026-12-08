/*
Job status lookup (what the frontend polls while waiting for an analysis).
get takes an analysis id (the 64-character cache key) and returns where it's up to:
done: the finished analysis is in the cache;
queued: waiting in line, with its position (jobs running now + jobs added before it + 1);
running: being analysed right now, with progress if the worker reported any;
retrying: failed once and waiting to try again, with the attempt number;
failed: with a safe error code and message (raw errors are never shown);
done but partial: some explanations failed, so the result wasn't cached
and comes straight from the finished job instead.
If a job completed but its result is gone, it says so and asks the user to analyse again.
Returns null for invalid ids, or jobs that never existed or have expired (the route turns this into a 404).
*/

import { parseFailure } from '../queue/failures.mjs';

const KEY_RE = /^[0-9a-f]{64}$/;
const WAITING = new Set(['waiting', 'prioritized', 'waiting-children']);

export function createJobStatus({ store, queue }) {
  async function position(job) {
    const [active, waiting] = await Promise.all([queue.getActive(0, 50), queue.getWaiting(0, 200)]);
    return active.length + waiting.filter((j) => j.timestamp < job.timestamp).length + 1;
  }

  async function get(id) {
    if (!KEY_RE.test(id)) return null;

    let cached = null;
    try { cached = await store.find(id); } catch (e) { console.error('cache lookup failed:', e.message); }
    if (cached) return { status: 'done', id, partial: false, analysis: cached };

    const job = await queue.getJob(id);
    if (!job) return null;                                   // never existed, or expired
    const state = await job.getState();

    if (WAITING.has(state)) return { status: 'queued', id, position: await position(job) };
    if (state === 'active') {
      const progress = job.progress && typeof job.progress === 'object' ? job.progress : null;
      return { status: 'running', id, progress };
    }
    if (state === 'delayed') return { status: 'retrying', id, attempt: job.attemptsMade + 1, maxAttempts: job.opts.attempts };
    if (state === 'failed') return { status: 'failed', id, failure: parseFailure(job.failedReason) };
    if (state === 'completed') {
      const r = job.returnvalue;
      if (r?.partial && r.analysis) return { status: 'done', id, partial: true, analysis: r.analysis };
      return { status: 'failed', id, failure: { code: 'RESULT_UNAVAILABLE', message: 'The result is no longer available. Please analyze the game again.' } };
    }
    return null;
  }

  return { get };
}