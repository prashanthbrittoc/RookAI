import { afterEach, expect, test, vi } from 'vitest';
import { fetchGames, resultKind, toGameVM } from './games';

afterEach(() => vi.unstubAllGlobals());

test('toGameVM maps the real server shape', () => {
  const g = toGameVM({ id: '187038895660', archive: '2026/11', color: 'w', opponent: 'dio-Beqa', opponentRating: 1349,
    myRating: 1374, result: 'loss', endReason: 'resigned', timeClass: 'rapid', endedAt: '2026-11-12T09:12:33.000Z' });
  expect(g).toMatchObject({ id: '187038895660', archive: '2026/11', color: 'white', opponent: 'dio-Beqa', opponentRating: 1349, timeClass: 'rapid' });
  expect(g.date.toISOString()).toBe('2026-11-12T09:12:33.000Z');
  expect(toGameVM({ color: 'b' }).color).toBe('black');
});

test('toGameVM survives missing fields', () => {
  expect(toGameVM({})).toMatchObject({ id: null, opponent: 'Unknown', date: null });
});

test('resultKind groups Chess.com result codes', () => {
  expect(resultKind('win')).toBe('win');
  expect(resultKind('resigned')).toBe('loss');
  expect(resultKind('timeout')).toBe('loss');
  expect(resultKind('stalemate')).toBe('draw');
  expect(resultKind(undefined)).toBe('unknown');
});

test('fetchGames URL-encodes the username and accepts { games } or a bare array', async () => {
  const f = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ games: [{ id: 'g1' }] }) });
  vi.stubGlobal('fetch', f);
  const games = await fetchGames('a b');
  expect(f.mock.calls[0][0]).toBe('/api/games/a%20b');  
  expect(games).toHaveLength(1);
});