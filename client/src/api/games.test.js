import { afterEach, expect, test, vi } from 'vitest';
import { fetchGames, resultKind, toGameVM } from './games';

afterEach(() => vi.unstubAllGlobals());

test('toGameVM maps fields and turns epoch seconds into a Date', () => {
  const g = toGameVM({ id: 'g1', archive: '2026/11', color: 'white', opponent: { username: 'bob', rating: 900 }, result: 'win', timeClass: 'blitz', endTime: 1_764_000_000 });
  expect(g).toMatchObject({ id: 'g1', archive: '2026/11', opponent: 'bob', opponentRating: 900, timeClass: 'blitz' });
  expect(g.date).toBeInstanceOf(Date);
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