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

export function makeTestApp({ chesscom, analyses } = {}) {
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
  return createApp({ auth, chesscom, analyses, allowedOrigins: [ALLOWED] });
}

export async function loggedInAgent(app) {
  const agent = request.agent(app);
  await agent.post('/auth/signup').send(creds).expect(201);
  return agent;
}