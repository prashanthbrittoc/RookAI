import { expect, test } from 'vitest';
import { describeJob } from './jobView';

test('queued at position 1 is next in line', () => {
  expect(describeJob({ status: 'queued', position: 1 }).label).toMatch(/Next in line/);
});

test('queued at position 3 has 2 ahead', () => {
  expect(describeJob({ status: 'queued', position: 3 }).label).toMatch(/2 ahead/);
});

test('engine progress shows the count and a percentage between 10 and 80', () => {
  const v = describeJob({ status: 'running', progress: { stage: 'engine', done: 20, total: 40 } });
  expect(v.label).toBe('Analyzing position 20 of 40');
  expect(v.pct).toBeGreaterThan(10);
  expect(v.pct).toBeLessThan(80);
});

test('running with no progress yet is starting the engine', () => {
  expect(describeJob({ status: 'running', progress: null }).label).toBe('Starting the engine…');
});

test('explaining stage is at 90%', () => {
  expect(describeJob({ status: 'running', progress: { stage: 'explaining' } }).pct).toBe(90);
});

test('retrying mentions the attempt numbers', () => {
  expect(describeJob({ status: 'retrying', attempt: 2, maxAttempts: 3 }).label).toMatch(/2 of 3/);
});