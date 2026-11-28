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