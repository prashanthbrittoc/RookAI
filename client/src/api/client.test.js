import { afterEach, expect, test, vi } from 'vitest';
import { api, setUnauthorizedHandler } from './client';

const reply = (status, body) => vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });

afterEach(() => { vi.unstubAllGlobals(); setUnauthorizedHandler(null); });

test('returns parsed JSON and always sends the cookie', async () => {
  const f = reply(200, { hello: 'world' });
  vi.stubGlobal('fetch', f);
  expect(await api('/ping')).toEqual({ hello: 'world' });
  expect(f).toHaveBeenCalledWith('/api/ping', expect.objectContaining({ credentials: 'include', method: 'GET' }));
});

test('maps the server error shape to an ApiError', async () => {
  vi.stubGlobal('fetch', reply(429, { error: { code: 'QUOTA_EXCEEDED', message: 'No analyses left', details: { limit: 5 } } }));
  await expect(api('/analyze', { method: 'POST', body: {} })).rejects.toMatchObject({
    status: 429, code: 'QUOTA_EXCEEDED', message: 'No analyses left', details: { limit: 5 },
  });
});

test('a non-JSON error body still gives a sensible ApiError', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, json: async () => { throw new Error('not json'); } }));
  await expect(api('/games')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
});

test('a network failure becomes ApiError NETWORK', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(api('/games')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
});

test('an AbortError passes through untouched', async () => {
  const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abort));
  await expect(api('/games')).rejects.toBe(abort);
});

test('401 on a normal call triggers the logout handler, but not on /auth/*', async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  vi.stubGlobal('fetch', reply(401, { error: { code: 'UNAUTHENTICATED', message: 'Please log in' } }));
  await api('/games').catch(() => {});
  expect(handler).toHaveBeenCalledTimes(1);
  await api('/auth/login', { method: 'POST', body: {} }).catch(() => {});
  expect(handler).toHaveBeenCalledTimes(1);
});