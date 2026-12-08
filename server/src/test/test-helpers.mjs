/*
Test helpers (shared setup for the API tests).
makeTestApp builds the real Express app, but with an in-memory fake user store (a Map)
instead of MongoDB, and fake password hashing ("h:" + password) instead of slow bcrypt,
so tests run fast and need no database.
The fake store behaves like the real one: duplicate emails throw DuplicateEmailError.
The Chess.com client can be passed in as a fake, and only http://localhost:5173 is an allowed origin.
JWT_SECRET is set to a 40-character test value so tokens can be signed.
loggedInAgent creates a supertest agent, signs up a test user, and keeps the login cookie,
so later requests made with that agent are already logged in.
creds is the test email and password the tests use.
*/

import request from 'supertest';
import { createApp } from '../app.mjs';
import { createAuthService } from '../services/auth-service.mjs';
import { DuplicateEmailError } from '../db/user-store.mjs';

process.env.JWT_SECRET = 'x'.repeat(40);
export const ALLOWED = 'http://localhost:5173';
export const creds = { email: 'a@b.com', password: 'supersecret1' };

export const creds2 = { email: 'c@d.com', password: 'supersecret2' };

export const TEST_LIMITS = {
  login: { windowMs: 60_000, limit: 1000 }, signup: { windowMs: 60_000, limit: 1000 },
  games: { windowMs: 60_000, limit: 1000 }, analyze: { windowMs: 60_000, limit: 1000 },
  jobs: { windowMs: 60_000, limit: 1000 }
};

const defaultQuota = { status: async () => ({ limit: 5, used: 0, remaining: 5, resetsAt: null }) };

export function makeTestApp({ chesscom, analyses, limits = TEST_LIMITS, quota = defaultQuota } = {}) {
  const db = new Map();
  const users = {
    findByEmail: async (e) => db.get(e) ?? null,
    findById: async (id) => [...db.values()].find((u) => u.id === id) ?? null,
    create: async ({ email, passwordHash }) => {
      if (db.has(email)) throw new DuplicateEmailError();
      const u = { id: String(db.size + 1), email, plan: 'free', passwordHash };
      db.set(email, u);
      return u;
    },
  };
  const auth = createAuthService({ users, hash: async (p) => `h:${p}`, verify: async (p, h) => h === `h:${p}` });
  return createApp({ auth, chesscom, analyses, allowedOrigins: [ALLOWED], limits, quota});
}

export async function loggedInAgent(app, c = creds) {
  const agent = request.agent(app);
  await agent.post('/auth/signup').send(c).expect(201);
  return agent;
}

