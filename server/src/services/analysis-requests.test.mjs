import { createAnalysisRequests } from './analysis-requests.mjs';
import { analysisKeyFor } from './analysis-service.mjs';

const input = { pgn: '1. e4 e5 2. Nf3 Nc6', color: 'w', level: 'beginner', userId: 'u1' };
const KEY = analysisKeyFor(input).key;

function setup({ cache = null, jobs = [], guard } = {}) {
  const added = [], removed = [], events = [], guardCalls = [];
  const live = jobs.map(([id, state, userId = 'x']) => ({
    id, state, data: { userId },
    getState: async () => state,
    remove: async () => { removed.push(id); live.splice(live.findIndex((j) => j.id === id), 1); },
  }));
  const queue = {
    getJob: async (id) => live.find((j) => j.id === id) ?? null,
    getJobs: async () => live.filter((j) => !['completed', 'failed'].includes(j.state)),
    add: async (name, data, opts) => { added.push({ name, data, opts }); },
  };
  const store = { find: cache instanceof Error ? async () => { throw cache; } : async () => cache };
  const g = guard ?? (async (a) => { guardCalls.push(a); });
  const svc = createAnalysisRequests({ store, queue, guard: g, recordEvent: async (e) => events.push(e) });
  return { svc, added, removed, events, guardCalls };
}

test('a cached analysis is returned at once: no job, no quota check, a hit event', async () => {
  const { svc, added, guardCalls, events } = setup({ cache: { cacheKey: KEY, costUsd: 0.02 } });
  expect(await svc.request(input)).toMatchObject({ status: 'done', id: KEY });
  expect(added).toHaveLength(0);
  expect(guardCalls).toHaveLength(0);
  expect(events[0]).toMatchObject({ cached: true, savedUsd: 0.02, userId: 'u1' });
});

test('a miss checks the quota and enqueues with jobId = cache key', async () => {
  const { svc, added, guardCalls } = setup();
  expect(await svc.request(input)).toEqual({ status: 'queued', id: KEY });
  expect(guardCalls).toEqual([{ userId: 'u1', pending: 0, globalPending: 0 }]);
  expect(added).toHaveLength(1);
  expect(added[0].opts).toEqual({ jobId: KEY });
  expect(added[0].data).toMatchObject({ color: 'w', level: 'beginner', userId: 'u1' });
});

test('joining a running job costs nothing: no new job, no quota check', async () => {
  const { svc, added, guardCalls } = setup({ jobs: [[KEY, 'active', 'u2']] });
  expect(await svc.request(input)).toEqual({ status: 'running', id: KEY });
  expect(added).toHaveLength(0);
  expect(guardCalls).toHaveLength(0);
});

test('a finished job with nothing cached is removed and re-enqueued', async () => {
  const { svc, added, removed } = setup({ jobs: [[KEY, 'completed']] });
  expect((await svc.request(input)).status).toBe('queued');
  expect(removed).toEqual([KEY]);
  expect(added).toHaveLength(1);
});

test('the quota check sees how many jobs are already queued', async () => {
  const { svc, guardCalls } = setup({ jobs: [['a'.repeat(64), 'waiting', 'u1'], ['b'.repeat(64), 'active', 'u1'], ['c'.repeat(64), 'waiting', 'u2']] });
  await svc.request(input);
  expect(guardCalls[0]).toEqual({ userId: 'u1', pending: 2, globalPending: 3 });
});

test('a refused quota check enqueues nothing', async () => {
  const { svc, added } = setup({ guard: async () => { throw Object.assign(new Error('no'), { status: 429 }); } });
  await expect(svc.request(input)).rejects.toMatchObject({ status: 429 });
  expect(added).toHaveLength(0);
});

test('a cache outage does not block analysis (fails open)', async () => {
  const { svc, added } = setup({ cache: new Error('db down') });
  expect((await svc.request(input)).status).toBe('queued');
  expect(added).toHaveLength(1);
});

test('an invalid PGN is rejected before any I/O', async () => {
  const { svc, added } = setup();
  await expect(svc.request({ ...input, pgn: 'garbage' })).rejects.toMatchObject({ status: 422, code: 'GAME_NOT_ANALYZABLE' });
  expect(added).toHaveLength(0);
});

test('two users analyzing the same game get the same job ID', async () => {
  const a = setup(); const b = setup();
  expect((await a.svc.request(input)).id).toBe((await b.svc.request({ ...input, userId: 'u2' })).id);
});