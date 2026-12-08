import { isRetryable, toPublicFailure, parseFailure } from './failures.mjs';
import { EngineError } from '../engine/engine.mjs';
import { HttpError } from '../utils/http-error.mjs';

test('an engine crash is retryable, an engine timeout is not', () => {
  expect(isRetryable(new EngineError('engine crashed'))).toBe(true);
  expect(isRetryable(new EngineError('analysis timed out'))).toBe(false);
});
test('our own validation errors are never retried', () => {
  expect(isRetryable(new HttpError(422, 'GAME_NOT_ANALYZABLE', 'bad pgn'))).toBe(false);
});
test('Claude 429/5xx and network errors are retryable, unknown errors are not', () => {
  expect(isRetryable(Object.assign(new Error('x'), { status: 429 }))).toBe(true);
  expect(isRetryable(Object.assign(new Error('x'), { status: 503 }))).toBe(true);
  expect(isRetryable(Object.assign(new Error('x'), { code: 'ECONNRESET' }))).toBe(true);
  expect(isRetryable(new Error('weird'))).toBe(false);
});
test('public failures never contain raw error text', () => {
  const f = toPublicFailure(new Error('sk-ant-secret exploded'));
  expect(JSON.stringify(f)).not.toContain('secret');
  expect(f.code).toBe('ANALYSIS_FAILED');
});
test('a public failure survives the round trip through failedReason', () => {
  const f = toPublicFailure(new EngineError('engine crashed'));
  expect(parseFailure(JSON.stringify(f))).toEqual(f);
  expect(parseFailure('garbage').code).toBe('ANALYSIS_FAILED');
});