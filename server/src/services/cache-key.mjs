/*
Cache key helpers.
gameHash reads the PGN and makes a SHA-256 hash of just the moves, ignoring headers,
player names, dates and clock times, so the same game always gets the same hash
however it was exported. Throws "Invalid PGN" if the PGN can't be read or has no moves.
cacheKey combines the game hash with everything that changes the result
(colour, depth, level, model, prompt version, analysis version) into one hash.
The parts are always in the same order, so the same inputs always give the same key.
ANALYSIS_VERSION should be bumped whenever thresholds, filters or engine settings change,
so old cached results stop matching and get re-analysed.
*/

import crypto from 'crypto';
import { Chess } from 'chess.js';
import { HttpError } from '../utils/http-error.mjs';

// Bump when thresholds, filters or engine settings change, so old results stop matching
export const ANALYSIS_VERSION = 'a1';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// Hash of the moves only (headers and clock comments are ignored)
export function gameHash(pgn) {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn);
  } catch {
    throw new HttpError(422, 'GAME_NOT_ANALYZABLE', 'Invalid PGN');
  }
  const moves = chess.history();
  if (moves.length === 0) throw new Error('Invalid PGN');
  return sha256(moves.join(' '));
}

export function cacheKey({ gameHash, color, depth, level, model, promptVersion }) {
  // fixed order, so the same inputs always produce the same key
  return sha256([gameHash, color, depth, level, model, promptVersion, ANALYSIS_VERSION].join('|'));
}