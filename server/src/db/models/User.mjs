/*
User database model (MongoDB / Mongoose).
Stores each account's email (unique, saved in lowercase with spaces trimmed),
the bcrypt password hash, and their plan (only "free" for now).
The password hash is left out of query results by default, so it can't leak into API responses.
To check it at login you have to ask for it on purpose with .select('+passwordHash').
Timestamps record when the account was created and updated.
*/

import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false }, // never returned by default
    plan: { type: String, enum: ['free'], default: 'free' },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', UserSchema);