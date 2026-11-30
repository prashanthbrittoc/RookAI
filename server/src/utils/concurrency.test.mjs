import { mapLimit } from './concurrency.mjs';
import { createLimiter } from './concurrency.mjs';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('never exceeds the limit and keeps input order', async () => {
  let running = 0, peak = 0;
  const res = await mapLimit([1, 2, 3, 4, 5, 6], 2, async (n) => {
    running++; peak = Math.max(peak, running);
    await sleep(10);
    running--;
    return n * 2;
  });
  expect(peak).toBeLessThanOrEqual(2);
  expect(res.map((r) => r.value)).toEqual([2, 4, 6, 8, 10, 12]);
});

test('one failure does not stop the others', async () => {
  const res = await mapLimit([1, 2, 3], 2, async (n) => {
    if (n === 2) throw new Error('boom');
    return n;
  });
  expect(res.map((r) => r.ok)).toEqual([true, false, true]);
});

test('never runs more than max at once, and all results come back', async () => {
  const limit = createLimiter(2);
  let active = 0, peak = 0;
  const job = (n) => async () => {
    active++; peak = Math.max(peak, active);
    await sleep(20);
    active--;
    return n;
  };
  const results = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => limit(job(n))));
  expect(peak).toBeLessThanOrEqual(2);
  expect(results).toEqual([1, 2, 3, 4, 5, 6]);
});

test('a failing job does not block the next one', async () => {
  const limit = createLimiter(1);
  await expect(limit(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  await expect(limit(async () => 'ok')).resolves.toBe('ok');
});

test('a job that throws synchronously does not block the next one', async () => {
  const limit = createLimiter(1);
  await expect(limit(() => { throw new Error('sync'); })).rejects.toThrow('sync');
  await expect(limit(async () => 'ok')).resolves.toBe('ok');
});