/*
Auth service (signup and login logic).
signup hashes the password with bcrypt and creates the user. If the email is already registered,
it throws a 409 EMAIL_TAKEN error.
login looks up the user by email and checks the password against the stored hash.
A wrong email and a wrong password both give the same 401 "Incorrect email or password",
so nobody can tell which emails have accounts.
When the email doesn't exist it still checks against a dummy hash, so both cases take
about the same time and the response speed doesn't reveal anything either.
Only id, email and plan are returned (publicUser), never the password hash.
The user store and hash functions are passed in, so tests can use fakes.
*/

import { hashPassword, verifyPassword } from '../auth/password.mjs';
import { DuplicateEmailError } from '../db/user-store.mjs';
import { HttpError } from '../utils/http-error.mjs';

const publicUser = (u) => ({ id: u.id, email: u.email, plan: u.plan });

export function createAuthService({ users, hash = hashPassword, verify = verifyPassword }) {
  // Compared against when the email doesn't exist, so "no such user" takes about as long as "wrong password"
  let dummyHash;

  async function me(userId) {
    const u = await users.findById(userId);
    if (!u) throw new HttpError(401, 'UNAUTHENTICATED', 'Please log in'); // valid token, but the account is gone
    return publicUser(u);
  }

  async function signup({ email, password }) {
    const passwordHash = await hash(password);
    try {
      return publicUser(await users.create({ email, passwordHash }));
    } catch (e) {
      if (e instanceof DuplicateEmailError) throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
      throw e;
    }
  }

  async function login({ email, password }) {
    const user = await users.findByEmail(email);
    dummyHash ??= await hash('not-a-real-password');
    const ok = await verify(password, user?.passwordHash ?? dummyHash);
    if (!user || !ok) throw new HttpError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
    return publicUser(user);
  }

  return { signup, login, me };
}