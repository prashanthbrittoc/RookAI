/*
Concurrency helper.
mapLimit runs an async function on every item in a list, with at most `limit` running at once
(e.g. 3 Claude requests at a time instead of all at once, to avoid rate limits).
It starts up to `limit` workers, and each one keeps taking the next unprocessed item until none are left.
Results come back in the same order as the input. Each result is either
{ ok: true, value } or { ok: false, error }, so one failure never stops the others.
*/

export async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (true) {
      const i = next++;          // safe: JavaScript runs this line without interruption
      if (i >= items.length) return;
      try {
        results[i] = { ok: true, value: await fn(items[i], i) };
      } catch (error) {
        results[i] = { ok: false, error };
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/*
Concurrency limiter (a simple queue).
createLimiter(max) returns a function that runs async jobs with at most `max` running at once.
Extra jobs wait in a queue and start in order as soon as a running job finishes.
Each call returns a promise that resolves or rejects with that job's own result,
so the caller just awaits it as if it ran directly.
Used to make sure only one analysis uses the Stockfish engine at a time
(createLimiter(1)), so two users' games never get mixed up.
*/

export function createLimiter(max) {
  let active = 0;
  const queue = [];
  const next = () => {
    if (active >= max || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    Promise.resolve().then(fn).then(resolve, reject).finally(() => { active--; next(); });
  };
  return (fn) => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}