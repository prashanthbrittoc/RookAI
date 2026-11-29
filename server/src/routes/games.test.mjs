import request from 'supertest';
import { makeTestApp, loggedInAgent } from '../test/test-helpers.mjs';
import { createChessComClient } from '../services/chesscom.mjs';

const BASE = 'https://api.chess.com/pub/player/someone/games';
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const raw = (id, endTime) => ({
  url: `https://www.chess.com/game/live/${id}`, pgn: '1. e4 e5', rules: 'chess',
  time_class: 'rapid', time_control: '600', rated: true, end_time: endTime,
  white: { username: 'someone', rating: 1450, result: 'win' },
  black: { username: 'rival', rating: 1400, result: 'resigned' },
});

function appWith(routes) {
  const calls = [];
  const fetch = async (url) => { calls.push(url); return routes[url] ?? json({}, 404); };
  return { app: makeTestApp({ chesscom: createChessComClient({ fetch }) }), calls };
}
const month = { [`${BASE}/archives`]: json({ archives: [`${BASE}/2026/11`] }),
                [`${BASE}/2026/11`]: json({ games: [raw(1, 1793500000), raw(2, 1793600000)] }) };

test('requires login', async () => {
  const { app } = appWith(month);
  const res = await request(app).get('/games/someone');
  expect([res.status, res.body.error.code]).toEqual([401, 'UNAUTHENTICATED']);
});

test('returns the newest games first, without PGNs', async () => {
  const { app } = appWith(month);
  const agent = await loggedInAgent(app);
  const res = await agent.get('/games/someone').expect(200);
  expect(res.body.games.map((g) => g.id)).toEqual(['2', '1']);
  expect(res.body.games[0]).toMatchObject({ color: 'w', opponent: 'rival', result: 'win', archive: '2026/11' });
  expect(JSON.stringify(res.body)).not.toContain('1. e4');
});

test('usernames are case-insensitive', async () => {
  const { app } = appWith(month);
  const agent = await loggedInAgent(app);
  await agent.get('/games/SomeOne').expect(200);
});

test('invalid username is 400 and never reaches Chess.com', async () => {
  const { app, calls } = appWith(month);
  const agent = await loggedInAgent(app);
  const res = await agent.get('/games/bad%20name!');
  expect([res.status, res.body.error.code]).toEqual([400, 'INVALID_USERNAME']);
  expect(calls).toHaveLength(0);
});

test('unknown Chess.com user is 404', async () => {
  const { app } = appWith({});
  const agent = await loggedInAgent(app);
  const res = await agent.get('/games/someone');
  expect([res.status, res.body.error.code]).toEqual([404, 'USER_NOT_FOUND']);
});

test('Chess.com rate limit is passed on as 429', async () => {
  const { app } = appWith({ [`${BASE}/archives`]: json({}, 429) });
  const agent = await loggedInAgent(app);
  expect((await agent.get('/games/someone')).status).toBe(429);
});

test.each(['0', '31', 'abc'])('limit=%s is rejected', async (limit) => {
  const { app } = appWith(month);
  const agent = await loggedInAgent(app);
  const res = await agent.get(`/games/someone?limit=${limit}`);
  expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
});