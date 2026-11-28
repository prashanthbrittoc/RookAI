/*
JWT login token helpers.
Creates a signed token holding the user's ID when they log in (valid for 7 days),
and verifies that token on later requests to find out who the user is.
Verification throws an error if the token was tampered with or has expired.
The algorithm is fixed to HS256 so a forged token can't switch it.
*/

import jwt from 'jsonwebtoken';

export function signToken(userId, { secret = process.env.JWT_SECRET, expiresIn = '7d' } = {}) {
  return jwt.sign({ sub: String(userId) }, secret, { algorithm: 'HS256', expiresIn });
}

export function verifyToken(token, { secret = process.env.JWT_SECRET } = {}) {
  return jwt.verify(token, secret, { algorithms: ['HS256'] }); // pin the algorithm; throws if invalid or expired
}