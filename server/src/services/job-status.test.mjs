import { createJobStatus } from './job-status.mjs';

const ID = 'a'.repeat(64);
const mkJob = (o = {}) => ({ id: ID, timestamp: 1000, progress: 0, attemptsMade: 0, opts: { attempts: 2 }, getState: async () => o.state, ...o });
const setup = ({ cached = null, job = null, waiting = [], active = [] } = {}) =>
  createJobStatus({
    store: { find: async () => cached },
    queue: { getJob: async () => job, getWaiting: async () => waiting, getActive: async () => active },
  }).get;

test('a cached analysis is done, whatever the queue says', async () => {
  const get = setup({ cached: { cacheKey: ID } });
  expect(await get(ID)).toMatchObject({ status: 'done', partial: false, analysis: { cacheKey: ID } });
});

test('a malformed or unknown id gives null', async () => {
  expect(await setup()('nope')).toBeNull();
  expect(await setup()(ID)).toBeNull();
});

test('queued: position counts active jobs and older waiting jobs only', async () => {
  const get = setup({
    job: mkJob({ state: 'waiting' }),
    active: [{}],
    waiting: [{ timestamp: 900 }, { timestamp: 1100 }],
  });
  expect(await get(ID)).toEqual({ status: 'queued', id: ID, position: 3 });
});

test('running: reports the progress object, or null when there is none yet', async () => {
  const p = { stage: 'engine', done: 5, total: 40 };
  expect(await setup({ job: mkJob({ state: 'active', progress: p }) })(ID)).toEqual({ status: 'running', id: ID, progress: p });
  expect((await setup({ job: mkJob({ state: 'active', progress: 0 }) })(ID)).progress).toBeNull();
});

test('delayed means a retry is scheduled', async () => {
  const s = await setup({ job: mkJob({ state: 'delayed', attemptsMade: 1 }) })(ID);
  expect(s).toEqual({ status: 'retrying', id: ID, attempt: 2, maxAttempts: 2 });
});

test('completed + partial: served from the job, flagged partial', async () => {
  const analysis = { cacheKey: ID };
  const s = await setup({ job: mkJob({ state: 'completed', returnvalue: { partial: true, analysis } }) })(ID);
  expect(s).toMatchObject({ status: 'done', partial: true, analysis });
});

test('completed but nothing cached and not partial: tell the user to retry', async () => {
  const s = await setup({ job: mkJob({ state: 'completed', returnvalue: { partial: false } }) })(ID);
  expect(s).toMatchObject({ status: 'failed', failure: { code: 'RESULT_UNAVAILABLE' } });
});

test('failed: raw error text never reaches the client', async () => {
  const s = await setup({ job: mkJob({ state: 'failed', failedReason: 'ECONNREFUSED sk-ant-secret' }) })(ID);
  expect(s).toMatchObject({ status: 'failed', failure: { code: 'ANALYSIS_FAILED' } });
  expect(JSON.stringify(s)).not.toContain('secret');
});

test('failed with one of our own JSON reasons: passes code and message through', async () => {
  const reason = JSON.stringify({ code: 'ENGINE_FAILED', message: 'The chess engine failed.' });
  expect((await setup({ job: mkJob({ state: 'failed', failedReason: reason }) })(ID)).failure.code).toBe('ENGINE_FAILED');
});