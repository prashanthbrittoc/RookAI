import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { startPolling } from './poller';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// Each call returns (or throws) the next item
const seq = (...items) => {
  const q = [...items];
  return vi.fn(async () => { const x = q.shift(); if (x instanceof Error) throw x; return x; });
};
const netErr = () => Object.assign(new Error('offline'), { status: 0 });

test('polls every second until done, then stops', async () => {
  const fetchJob = seq({ status: 'queued' }, { status: 'running' }, { status: 'done' });
  const onJob = vi.fn();
  startPolling({ fetchJob, onJob, onError: vi.fn() });
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(1000);
  await vi.advanceTimersByTimeAsync(1000);
  await vi.advanceTimersByTimeAsync(10_000);          // nothing more should happen
  expect(fetchJob).toHaveBeenCalledTimes(3);
  expect(onJob.mock.calls.map(([j]) => j.status)).toEqual(['queued', 'running', 'done']);
});

test('the returned function stops polling', async () => {
  const fetchJob = vi.fn(async () => ({ status: 'running' }));
  const stop = startPolling({ fetchJob, onJob: vi.fn(), onError: vi.fn() });
  await vi.advanceTimersByTimeAsync(0);
  stop();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(fetchJob).toHaveBeenCalledTimes(1);
});

test('a 404 stops immediately and reports the error', async () => {
  const gone = Object.assign(new Error('gone'), { status: 404 });
  const fetchJob = seq(gone);
  const onError = vi.fn();
  startPolling({ fetchJob, onJob: vi.fn(), onError });
  await vi.advanceTimersByTimeAsync(10_000);
  expect(onError).toHaveBeenCalledWith(gone);
  expect(fetchJob).toHaveBeenCalledTimes(1);
});

test('network blips are retried with backoff and recover', async () => {
  const fetchJob = seq(netErr(), netErr(), { status: 'done' });
  const onJob = vi.fn(); const onError = vi.fn();
  startPolling({ fetchJob, onJob, onError });
  await vi.advanceTimersByTimeAsync(0);
  await vi.advanceTimersByTimeAsync(2000);            // after failure 1
  await vi.advanceTimersByTimeAsync(4000);            // after failure 2
  expect(onError).not.toHaveBeenCalled();
  expect(onJob).toHaveBeenCalledWith({ status: 'done' });
});

test('five failures in a row give up and report', async () => {
  const fetchJob = seq(netErr(), netErr(), netErr(), netErr(), netErr());
  const onError = vi.fn();
  startPolling({ fetchJob, onJob: vi.fn(), onError });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetchJob).toHaveBeenCalledTimes(5);
  expect(onError).toHaveBeenCalledTimes(1);
});

test('an AbortError is ignored quietly', async () => {
  const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
  const onError = vi.fn();
  startPolling({ fetchJob: seq(abort), onJob: vi.fn(), onError });
  await vi.advanceTimersByTimeAsync(10_000);
  expect(onError).not.toHaveBeenCalled();
});