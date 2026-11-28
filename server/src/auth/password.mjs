/*
Password hashing helpers.
Hashes passwords with bcrypt before they are saved, and checks a typed password
against the stored hash at login. Plain passwords are never stored.
The cost (how slow and secure the hashing is) defaults to 12 and can be changed with BCRYPT_COST.
*/

import bcrypt from 'bcrypt';

const COST = Number(process.env.BCRYPT_COST || 12);
export const hashPassword = (pw, cost = COST) => bcrypt.hash(pw, cost);
export const verifyPassword = (pw, hash) => bcrypt.compare(pw, hash);