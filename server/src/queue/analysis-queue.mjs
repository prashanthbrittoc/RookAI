/*
Analysis job queue (BullMQ), with retries and progress.
createAnalysisQueue creates the queue. Each job gets up to 2 attempts, waiting 5 seconds
before the retry. Finished jobs are kept for 10 minutes and failed jobs for 24 hours.
runAnalysisJob runs the normal analysis and returns a small summary. For a partial result
it also includes the analysis itself, because partial results aren't cached and the
status endpoint has to read them from the job.
It's kept separate from BullMQ so tests can call it without Redis.
processAnalysisJob is what the worker runs. It reports progress to the job (if saving
progress fails, it's ignored so the analysis carries on). On failure it logs the real error,
stores only a safe JSON code and message as the failure reason, and either lets BullMQ retry
(for retryable errors) or throws UnrecoverableError to stop retrying straight away.
createAnalysisWorker starts a worker that runs up to 2 jobs at a time and logs completions and failures.
*/

import { Queue, Worker, UnrecoverableError } from 'bullmq';
import { getOrCreateAnalysis } from '../services/analysis-service.mjs';
import { isRetryable, toPublicFailure } from './failures.mjs';

export const QUEUE_NAME = 'analysis';
export const MAX_ATTEMPTS = 2;

export const createAnalysisQueue = (connection, { name = QUEUE_NAME, backoffMs = 5000 } = {}) =>
  new Queue(name, {
    connection,
    defaultJobOptions: 
    { 
      attempts: MAX_ATTEMPTS, 
      backoff: { type: 'exponential', delay: backoffMs },
      removeOnComplete: { age: 600 }, 
      removeOnFail: { age: 86_400 } 
    },
  });

// The job itself, kept apart from BullMQ so it can be tested without Redis.
// `deps` has NO guard: the quota was already checked when the job was enqueued.
export async function runAnalysisJob(data, deps, { onProgress } = {}) {
  const result = await getOrCreateAnalysis({ ...data, onProgress }, deps);
  const partial = result.failures.length > 0;
  return {
    cacheKey: result.analysis.cacheKey,
    cached: result.cached,
    partial,
    failures: result.failures.map(({ ply, kind }) => ({ ply, kind })),
    ...(partial ? { analysis: result.analysis } : {})
  };
}

export function createAnalysisWorker({ connection, deps, concurrency = 2 }) {
  const worker = new Worker(QUEUE_NAME, (job) => processAnalysisJob(job, deps), { connection, concurrency });
  worker.on('completed', (job) => console.log(`job ${job.id.slice(0, 8)} completed`));
  worker.on('failed', (job, err) => console.error(`job ${job?.id?.slice(0, 8)} failed: ${err.message}`));
  worker.on('error', (err) => console.error('worker error:', err.message));
  return worker;
}

export async function processAnalysisJob(job, deps) {
  // progress is cosmetic: a Redis hiccup must never fail the analysis
  const onProgress = (p) => { Promise.resolve().then(() => job.updateProgress(p)).catch(() => {}); };

  try {
    return await runAnalysisJob(job.data, deps, { onProgress });
  }
  catch (err) {
    console.error(`job ${job.id.slice(0, 8)} attempt ${job.attemptsMade + 1}/${MAX_ATTEMPTS}: ${err.message}`);
    const reason = JSON.stringify(toPublicFailure(err));        // the only thing stored as failedReason
    throw isRetryable(err) ? new Error(reason) : new UnrecoverableError(reason);   // Unrecoverable skips the remaining attempts
  }
}