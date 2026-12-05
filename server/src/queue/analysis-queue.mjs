/*
Analysis job queue (BullMQ).
createAnalysisQueue creates the "analysis" queue. Each job runs once with no automatic retry.
Finished jobs are kept in Redis for 10 minutes so the frontend can fetch the result,
and failed jobs are kept for 24 hours so you can see what went wrong.
runAnalysisJob does the actual work: it runs the normal analysis (cached or fresh) and returns
a small summary (cache key, whether it was cached, whether it's partial, and which explanations failed).
It's kept separate from BullMQ so tests can call it without Redis.
The quota isn't checked here, because it was already checked when the job was added.
createAnalysisWorker starts a worker that runs up to 2 analysis jobs at a time and logs
when each job completes or fails.
*/

import { Queue, Worker } from 'bullmq';
import { getOrCreateAnalysis } from '../services/analysis-service.mjs';

export const QUEUE_NAME = 'analysis';

export const createAnalysisQueue = (connection) =>
  new Queue(QUEUE_NAME, {
    connection,
    defaultJobOptions: { attempts: 1, removeOnComplete: { age: 600 }, removeOnFail: { age: 86_400 } },
  });

// The job itself, kept apart from BullMQ so it can be tested without Redis.
// `deps` has NO guard: the quota was already checked when the job was enqueued.
export async function runAnalysisJob(data, deps) {
  const result = await getOrCreateAnalysis(data, deps);
  return {
    cacheKey: result.analysis.cacheKey,
    cached: result.cached,
    partial: result.failures.length > 0,
    failures: result.failures.map(({ ply, kind }) => ({ ply, kind })),
  };
}

export function createAnalysisWorker({ connection, deps, concurrency = 2 }) {
  const worker = new Worker(QUEUE_NAME, (job) => runAnalysisJob(job.data, deps), { connection, concurrency });
  worker.on('completed', (job) => console.log(`job ${job.id.slice(0, 8)} completed`));
  worker.on('failed', (job, err) => console.error(`job ${job?.id?.slice(0, 8)} failed: ${err.message}`));
  worker.on('error', (err) => console.error('worker error:', err.message));
  return worker;
}