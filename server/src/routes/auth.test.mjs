import request from 'supertest';
import { createApp } from '../app.mjs';
import { createAuthService } from '../services/auth-service.mjs';
import { DuplicateEmailError } from '../db/user-store.mjs';
import { signToken } from '../auth/tokens.mjs';
import { ALLOWED, creds, makeTestApp, loggedInAgent } from '../test/test-helpers.mjs';

process.env.JWT_SECRET = 'x'.repeat(40);


describe('signup and login', () => {
  test('signup sets an httpOnly cookie and returns the user without a hash', async () => {
    const res = await request(makeTestApp()).post('/auth/signup').send(creds);
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({ id: '1', email: 'a@b.com', plan: 'free' });
    expect(res.headers['set-cookie'][0]).toMatch(/rookai_token=.+HttpOnly/);
    expect(JSON.stringify(res.body)).not.toMatch(/hash|h:/);
  });

  test('duplicate email is 409', async () => {
    const app = makeTestApp();
    await request(app).post('/auth/signup').send(creds);
    const res = await request(app).post('/auth/signup').send(creds);
    expect([res.status, res.body.error.code]).toEqual([409, 'EMAIL_TAKEN']);
  });

  test('wrong password and unknown email return identical responses', async () => {
    const app = makeTestApp();
    await request(app).post('/auth/signup').send(creds);
    const wrong = await request(app).post('/auth/login').send({ ...creds, password: 'wrongpass1' });
    const unknown = await request(app).post('/auth/login').send({ email: 'x@y.com', password: 'wrongpass1' });
    expect(wrong.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });
});

describe('protected routes', () => {
  test('signup -> me -> logout -> me', async () => {
    const agent = await loggedInAgent(makeTestApp());             // an agent keeps cookies like a browser
    const me = await agent.get('/auth/me').expect(200);
    expect(me.body.user.email).toBe('a@b.com');
    await agent.post('/auth/logout').expect(200);
    const after = await agent.get('/auth/me');
    expect([after.status, after.body.error.code]).toEqual([401, 'UNAUTHENTICATED']);
  });

  test('missing, tampered, expired and unknown-user tokens are all 401', async () => {
    const app = makeTestApp();
    await request(app).post('/auth/signup').send(creds);   // creates user "1"
    const get = (token) => request(app).get('/auth/me').set('Cookie', token ? `rookai_token=${token}` : '');
    const good = signToken('1');

    expect((await get()).status).toBe(401);
    expect((await get(good.slice(0, -3) + 'abc')).status).toBe(401);
    expect((await get(signToken('1', { expiresIn: -10 }))).status).toBe(401);
    expect((await get(signToken('999'))).status).toBe(401);   // valid signature, no such user
    expect((await get(good)).status).toBe(200);               // control: the untouched token works
  });
});

describe('origin check', () => {
  test('a state-changing request from a foreign Origin is blocked', async () => {
    const res = await request(makeTestApp()).post('/auth/login').set('Origin', 'http://evil.example').send(creds);
    expect([res.status, res.body.error.code]).toEqual([403, 'ORIGIN_NOT_ALLOWED']);
  });
  test('allowed Origin and no Origin both pass the check', async () => {
    const app = makeTestApp();
    expect((await request(app).post('/auth/login').set('Origin', ALLOWED).send(creds)).status).toBe(401);
    expect((await request(app).post('/auth/login').send(creds)).status).toBe(401);  // 401 = got past the check
  });
  test('GET requests are never origin-checked', async () => {
    expect((await request(makeTestApp()).get('/health').set('Origin', 'http://evil.example')).status).toBe(200);
  });
});

describe('input and error shape', () => {
  test('bad input is 400 with field details', async () => {
    const res = await request(makeTestApp()).post('/auth/signup').send({ email: 'nope', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });
  test('malformed JSON is 400 BAD_JSON', async () => {
    const res = await request(makeTestApp()).post('/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect([res.status, res.body.error.code]).toEqual([400, 'BAD_JSON']);
  });
  test('unknown routes use the same error shape', async () => {
    const res = await request(makeTestApp()).get('/nope');
    expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
  });
});