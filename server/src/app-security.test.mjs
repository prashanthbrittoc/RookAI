import request from 'supertest';
import { makeTestApp, loggedInAgent, creds, creds2, ALLOWED, TEST_LIMITS } from './test/test-helpers.mjs';

const EVIL = 'http://evil.example';
const small = (over) => ({ ...TEST_LIMITS, ...over });

describe('headers', () => {
  test('helmet headers are set and x-powered-by is gone', async () => {
    const res = await request(makeTestApp()).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
  test('responses are marked no-store', async () => {
    expect((await request(makeTestApp()).get('/health')).headers['cache-control']).toBe('no-store');
  });
});

describe('CORS', () => {
  test('preflight from the allowed origin echoes that origin and allows credentials', async () => {
    const res = await request(makeTestApp()).options('/analyze').set('Origin', ALLOWED)
      .set('Access-Control-Request-Method', 'POST').set('Access-Control-Request-Headers', 'content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });
  test('a foreign origin gets no CORS headers', async () => {
    const res = await request(makeTestApp()).options('/analyze').set('Origin', EVIL)
      .set('Access-Control-Request-Method', 'POST');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
  test('the origin header is never a wildcard', async () => {
    const res = await request(makeTestApp()).get('/health').set('Origin', ALLOWED);
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED);
  });
});

describe('rate limits', () => {
  test('failed logins are limited and the error has the standard shape plus Retry-After', async () => {
    const app = makeTestApp({ limits: small({ login: { windowMs: 60_000, limit: 3 } }) });
    const bad = () => request(app).post('/auth/login').send({ email: 'x@y.com', password: 'wrongpass1' });
    for (let i = 0; i < 3; i++) expect((await bad()).status).toBe(401);
    const res = await bad();
    expect([res.status, res.body.error.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    expect(res.headers['retry-after']).toBeDefined();
  });

  test('successful logins do not count against the limit', async () => {
    const app = makeTestApp({ limits: small({ login: { windowMs: 60_000, limit: 2 } }) });
    await request(app).post('/auth/signup').send(creds).expect(201);
    for (let i = 0; i < 5; i++) await request(app).post('/auth/login').send(creds).expect(200);
  });

  test('signup is limited', async () => {
    const app = makeTestApp({ limits: small({ signup: { windowMs: 60_000, limit: 1 } }) });
    await request(app).post('/auth/signup').send(creds).expect(201);
    expect((await request(app).post('/auth/signup').send(creds2)).status).toBe(429);
  });

  test('limits are per user, and a limited request never reaches the handler', async () => {
    let calls = 0;
    const chesscom = { getRecentGames: async () => { calls++; return []; } };
    const app = makeTestApp({ chesscom, limits: small({ games: { windowMs: 60_000, limit: 2 } }) });
    const a = await loggedInAgent(app, creds);
    const b = await loggedInAgent(app, creds2);

    await a.get('/games/someone').expect(200);
    await a.get('/games/someone').expect(200);
    expect((await a.get('/games/someone')).status).toBe(429);
    expect(calls).toBe(2);                       // the third request was stopped before the handler
    await b.get('/games/someone').expect(200);   // a different user is unaffected
  });
});

describe('input handling', () => {
  test('a non-JSON body is a clean 400, not a 500', async () => {
    const res = await request(makeTestApp()).post('/auth/login').set('Content-Type', 'text/plain').send('email=a');
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_ERROR']);
  });
  test('an oversized body is 413', async () => {
    const res = await request(makeTestApp()).post('/auth/login').send({ email: 'a'.repeat(20_000), password: 'x' });
    expect([res.status, res.body.error.code]).toEqual([413, 'BODY_TOO_LARGE']);
  });
  test('validation errors never echo the submitted password', async () => {
    const res = await request(makeTestApp()).post('/auth/signup').send({ email: 'bad', password: 'hunter2' });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });
});