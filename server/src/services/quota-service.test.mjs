import { createQuotaService } from './quota-service.mjs';

const DAY = 24 * 60 * 60 * 1000;

function setup({ weeklyLimit = 3, globalDailyLimit = 100 } = {}) {
  const rows = [];                       // { userId, createdAt, cached }
  let t = Date.UTC(2026, 11, 10);
  const usage = {
    userFreshSince: async (userId, since) =>
      rows.filter((r) => r.userId === userId && r.createdAt >= since).sort((a, b) => a.createdAt - b.createdAt),
    globalFreshCount: async (since) => rows.filter((r) => r.createdAt >= since).length,
  };
  const q = createQuotaService({ usage, now: () => t, weeklyLimit, globalDailyLimit });
  return {
    q, rows,
    add: (userId, daysAgo = 0) => rows.push({ userId, createdAt: new Date(t - daysAgo * DAY) }),
    advance: (ms) => { t += ms; },
  };
}

test('a new user has the full quota and no reset date', async () => {
  const { q } = setup();
  expect(await q.status('u1')).toEqual({ limit: 3, used: 0, pending: 0, remaining: 3, resetsAt: null });
});

test('only the last 7 days count, and users are independent', async () => {
  const { q, add } = setup();
  add('u1', 1); add('u1', 2); add('u1', 8); add('u2', 0);
  expect(await q.status('u1')).toMatchObject({ used: 2, remaining: 1 });
  expect(await q.status('u2')).toMatchObject({ used: 1 });
});

test('guard passes under the limit and throws QUOTA_EXCEEDED at it, with the exact reset time', async () => {
  const { q, add } = setup();
  add('u1', 5); add('u1', 3); add('u1', 1);       // oldest was 5 days ago -> frees in 2 days
  const err = await q.guard({ userId: 'u1' }).catch((e) => e);
  expect([err.status, err.code]).toEqual([429, 'QUOTA_EXCEEDED']);
  expect(err.details.limit).toBe(3);
  expect(new Date(err.details.resetsAt).getTime()).toBe(Date.UTC(2026, 11, 10) + 2 * DAY);
});

test('overshoot after a race: the reset waits for enough old analyses to expire', async () => {
  const { q, add } = setup();
  add('u1', 6); add('u1', 4); add('u1', 2); add('u1', 1);   // 4 used with a limit of 3
  const s = await q.status('u1');
  expect(s.remaining).toBe(0);
  expect(s.resetsAt.getTime()).toBe(Date.UTC(2026, 11, 10) + 3 * DAY);   // needs TWO to expire: the 4-days-ago one
});

test('the window slides: after the oldest expires the user can analyze again', async () => {
  const { q, add, advance } = setup();
  add('u1', 6); add('u1', 3); add('u1', 1);
  await expect(q.guard({ userId: 'u1' })).rejects.toMatchObject({ code: 'QUOTA_EXCEEDED' });
  advance(1.5 * DAY);                                        // the 6-day-old one is now 7.5 days old
  await expect(q.guard({ userId: 'u1' })).resolves.toBeUndefined();
});

test('the global daily ceiling returns 503', async () => {
  const { q, add } = setup({ globalDailyLimit: 2 });
  add('a', 0); add('b', 0);
  await expect(q.guard({ userId: 'c' })).rejects.toMatchObject({ status: 503, code: 'SERVICE_BUSY' });
});

test('no userId means no limit (scripts)', async () => {
  const { q } = setup({ weeklyLimit: 0 });
  await expect(q.guard({})).resolves.toBeUndefined();
});