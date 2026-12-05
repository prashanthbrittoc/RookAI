import request from 'supertest';
import { makeTestApp, loggedInAgent, ALLOWED } from '../test/test-helpers.mjs';
import { ChessComError } from '../services/chesscom-errors.mjs';
import { HttpError } from '../utils/http-error.mjs';

const KEY = 'a'.repeat(64);
const GAME = {
  id: '123', archive: '2026/11', color: 'w', opponent: 'rival', opponentRating: 1400,
  myRating: 650, result: 'loss', endReason: 'resigned', timeClass: 'rapid',
  endedAt: '2026-11-20T10:00:00.000Z', url: 'https://www.chess.com/game/live/123', pgn: '1. e4 e5',
};
const DOC = {
  cacheKey: KEY, color: 'w', level: 'beginner', depth: 10,
  moves: [{ ply: 1, played: 'e4' }], mistakes: [{ ply: 3 }], items: [{ ply: 3, title: 't' }],
  usage: { input_tokens: 5, output_tokens: 5 }, costUsd: 0.01, analysisVersion: 'a1', promptVersion: 'v2', model: 'm',
};
const body = { username: 'someone', gameId: '123', archive: '2026/11' };

// requestFn: optional fake for analyses.request (named so it doesn't clash with supertest's `request`)
function setup({ game = GAME, requestFn, find } = {}) {
  const calls = [];
  const chesscom = { getGameById: async () => (game instanceof Error ? Promise.reject(game) : game) };
  const analyses = {
    request: requestFn ?? (async (input) => { calls.push(input); return { status: 'queued', id: KEY }; }),
    find: find ?? (async (k) => (k === KEY ? DOC : null)),
  };
  return { app: makeTestApp({ chesscom, analyses }), calls };
}

const doneFn = async () => ({ status: 'done', id: KEY, analysis: DOC });

describe('POST /analyze', () => {
  test('requires login', async () => {
    const { app } = setup();
    expect((await request(app).post('/analyze').send(body)).status).toBe(401);
  });

  test('happy path: queued with 202, the server supplies pgn, color and level', async () => {
    const { app, calls } = setup();
    const res = await (await loggedInAgent(app)).post('/analyze').send(body).expect(202);
    expect(calls).toEqual([{ pgn: '1. e4 e5', color: 'w', level: 'beginner', userId: '1' }]);
    expect(res.body).toMatchObject({ id: KEY, status: 'queued' });
    expect(res.headers.location).toBe(`/jobs/${KEY}`);
    expect(res.body.game).toMatchObject({ opponent: 'rival', myRating: 650 });
    expect(res.body.game.pgn).toBeUndefined();
  });

  test('a client-sent level is ignored; rating decides it', async () => {
    const { app, calls } = setup({ game: { ...GAME, myRating: 1250 } });
    await (await loggedInAgent(app)).post('/analyze').send({ ...body, level: 'beginner', color: 'b' }).expect(202);
    expect(calls[0]).toMatchObject({ level: 'intermediate', color: 'w' });
  });

  test('a cached analysis comes back at once as 200 done', async () => {
    const res = await (await loggedInAgent(setup({ requestFn: doneFn }).app)).post('/analyze').send(body).expect(200);
    expect(res.body).toMatchObject({ status: 'done', id: KEY, cached: true });
    expect(res.body.analysis.items).toEqual([{ ply: 3, title: 't' }]);
  });

  test('internal cost fields are never returned', async () => {
    const res = await (await loggedInAgent(setup({ requestFn: doneFn }).app)).post('/analyze').send(body);
    const text = JSON.stringify(res.body);
    for (const leak of ['costUsd', 'usage', 'input_tokens', 'promptVersion', 'analysisVersion']) {
      expect(text).not.toContain(leak);
    }
  });

  test.each([
    [{ ...body, archive: '../x' }],
    [{ ...body, gameId: 'abc' }],
    [{ username: 'someone' }],
    [{}],
  ])('bad input %# is 400', async (bad) => {
    const res = await (await loggedInAgent(setup().app)).post('/analyze').send(bad);
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  test('game not found from Chess.com is 404', async () => {
    const { app } = setup({ game: new ChessComError('GAME_NOT_FOUND', 'Game not found') });
    const res = await (await loggedInAgent(app)).post('/analyze').send(body);
    expect([res.status, res.body.error.code]).toEqual([404, 'GAME_NOT_FOUND']);
  });

  test('an unanalyzable game is 422', async () => {
    const requestFn = async () => { throw new HttpError(422, 'GAME_NOT_ANALYZABLE', 'Invalid PGN'); };
    const res = await (await loggedInAgent(setup({ requestFn }).app)).post('/analyze').send(body);
    expect([res.status, res.body.error.code]).toEqual([422, 'GAME_NOT_ANALYZABLE']);
  });

  test('a foreign Origin is blocked', async () => {
    const res = await request(setup().app).post('/analyze').set('Origin', 'http://evil.example').send(body);
    expect(res.status).toBe(403);
  });
});

describe('GET /analysis/:id', () => {
  test('requires login', async () => {
    expect((await request(setup().app).get(`/analysis/${KEY}`)).status).toBe(401);
  });
  test('returns the public shape', async () => {
    const res = await (await loggedInAgent(setup().app)).get(`/analysis/${KEY}`).expect(200);
    expect(res.body.analysis).toMatchObject({ id: KEY });
    expect(res.body.analysis).toBeDefined();
    expect(JSON.stringify(res.body)).not.toContain('costUsd');
  });
  test.each(['nope', 'A'.repeat(64), `${KEY}x`])('malformed id %s is 404', async (id) => {
    const res = await (await loggedInAgent(setup().app)).get(`/analysis/${id}`);
    expect([res.status, res.body.error.code]).toEqual([404, 'ANALYSIS_NOT_FOUND']);
  });
  test('unknown id is 404', async () => {
    const res = await (await loggedInAgent(setup().app)).get(`/analysis/${'b'.repeat(64)}`);
    expect(res.status).toBe(404);
  });
  test('an unknown URL still returns the 404 shape, not a 401', async () => {
    const res = await request(setup().app).get('/nope');
    expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
  });
});

test('the response includes the remaining quota', async () => {
  const res = await (await loggedInAgent(setup().app)).post('/analyze').send(body);
  expect(res.body.quota).toEqual({ limit: 5, used: 0, remaining: 5, resetsAt: null });
});

test('QUOTA_EXCEEDED comes back as 429 with the reset time', async () => {
  const requestFn = async () => { throw new HttpError(429, 'QUOTA_EXCEEDED', 'used up', { limit: 5, resetsAt: '2026-12-09T00:00:00.000Z' }); };
  const res = await (await loggedInAgent(setup({ requestFn }).app)).post('/analyze').send(body);
  expect([res.status, res.body.error.code]).toEqual([429, 'QUOTA_EXCEEDED']);
  expect(res.body.error.details.resetsAt).toBe('2026-12-09T00:00:00.000Z');
});

test('GET /usage requires login and reports the caller\'s quota', async () => {
  const seen = [];
  const quota = { status: async (id) => { seen.push(id); return { limit: 5, used: 2, remaining: 3, resetsAt: null }; } };
  const app = makeTestApp({ chesscom: {}, analyses: {}, quota });
  expect((await request(app).get('/usage')).status).toBe(401);
  const res = await (await loggedInAgent(app)).get('/usage').expect(200);
  expect(res.body.quota.remaining).toBe(3);
  expect(seen).toEqual(['1']);
});