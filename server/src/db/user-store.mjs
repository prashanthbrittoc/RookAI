/*
User store (database layer for accounts).
findByEmail looks up a user by email and includes the password hash, for checking logins.
create saves a new user. If the email is already taken, MongoDB's unique index rejects it
(error code 11000) and this throws a DuplicateEmailError, so the signup route can reply "email already in use".
Results are converted to plain objects (id, email, plan, passwordHash), so the rest of the app
doesn't depend on Mongoose.
*/

import { User } from './models/User.mjs';
import mongoose from 'mongoose';

export class DuplicateEmailError extends Error {}

const plain = (u) => (u ? { id: String(u._id), email: u.email, plan: u.plan, passwordHash: u.passwordHash } : null);

export const mongoUserStore = {

  async findById(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    return plain(await User.findById(id).lean());
  },

  async findByEmail(email) {
    return plain(await User.findOne({ email }).select('+passwordHash').lean());
  },
  
  async create({ email, passwordHash }) {
    try {
      return plain(await User.create({ email, passwordHash }));
    } catch (e) {
      if (e.code === 11000) throw new DuplicateEmailError(); // the unique index is the real guard
      throw e;
    }
  },
};