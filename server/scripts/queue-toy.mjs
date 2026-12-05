/*
BullMQ practice script (toy example, dev tool).
Tries out a Redis-backed job queue before using one for real analyses.
Creates a queue and a worker that handles one job at a time. Each job takes about a second,
reports progress at 33%, 66% and 99%, and fails on purpose if its data has fail: true.
Adds three jobs: two with the same jobId "same" (the second is ignored, showing
how duplicate requests can be merged), and one, "other", that fails.
Prints the job counts before and after processing, and the final state of "same".
Then cleans up: stops the worker, deletes the queue's data from Redis and closes connections.
Needs Redis running locally (default localhost:6379).
*/

import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

const connection = new IORedis({ maxRetriesPerRequest: null });   // BullMQ requires this setting
const queue = new Queue('toy', { connection });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const worker = new Worker('toy', async (job) => {
  console.log('start', job.id, job.data);
  for (let i = 1; i <= 3; i++) { await sleep(300); await job.updateProgress(i * 33); }
  if (job.data.fail) throw new Error('boom');
  return { ok: true, id: job.id };
}, { connection, concurrency: 1 });

worker.on('completed', (job, result) => console.log('completed', job.id, result));
worker.on('failed', (job, err) => console.log('failed', job?.id, err.message));

await queue.add('t', { n: 1 }, { jobId: 'same' });
await queue.add('t', { n: 2 }, { jobId: 'same' });               // same ID: ignored
await queue.add('t', { n: 3, fail: true }, { jobId: 'other' });
console.log('counts:', await queue.getJobCounts());
await sleep(3000);
console.log('counts:', await queue.getJobCounts());
console.log('state of "same":', await (await queue.getJob('same')).getState());

await worker.close();
await queue.obliterate({ force: true });
await queue.close();
connection.disconnect();