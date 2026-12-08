/*
Job failure handling (the full version of the failures file).
isRetryable decides whether a failed analysis job should be tried again automatically:
our own validation errors (HttpError) and timeouts → no, since trying again won't help;
an engine crash → yes; Claude rate limits (429) or server errors (5xx) → yes;
network errors (connection reset, DNS failure) → yes; anything else → no.
toPublicFailure turns any error into a safe message for the user:
HttpError → its own code and message; timeout → ANALYSIS_TIMEOUT;
engine crash → ENGINE_FAILED; Claude busy or down → AI_UNAVAILABLE;
anything else → the generic ANALYSIS_FAILED.
parseFailure reads the failure back from the text BullMQ stored. Only a JSON object with
a code and message is trusted; anything else becomes the generic message.
*/

import { EngineError } from '../engine/engine.mjs';
import { HttpError } from '../utils/http-error.mjs';

const GENERIC = { code: 'ANALYSIS_FAILED', message: 'Something went wrong analyzing this game.' };
const TIMED_OUT = /timed out|timeout/i;

export function isRetryable(err) {
  if (err instanceof HttpError) return false;                    // our own validation errors
  if (err instanceof EngineError) return !TIMED_OUT.test(err.message);
  if (TIMED_OUT.test(err?.message ?? '')) return false;
  const s = err?.status;
  if (s === 429 || s >= 500) return true;                        // Claude busy or down (the SDK already retried 3x)
  return ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(err?.code);
}

export function toPublicFailure(err) {
  if (err instanceof HttpError) return { code: err.code, message: err.message };
  if (TIMED_OUT.test(err?.message ?? '')) return { code: 'ANALYSIS_TIMEOUT', message: 'This game took too long to analyze. Try a shorter game.' };
  if (err instanceof EngineError) return { code: 'ENGINE_FAILED', message: 'The chess engine failed on this game. Please try again.' };
  if (err?.status === 429 || err?.status >= 500) return { code: 'AI_UNAVAILABLE', message: 'The AI coach is busy right now. Please try again in a few minutes.' };
  return GENERIC;
}

export function parseFailure(reason) {
  try {
    const f = JSON.parse(reason);
    if (f?.code && f?.message) return { code: f.code, message: f.message };
  } catch { /* not our JSON: fall through */ }
  return GENERIC;   // raw error text never reaches the client
}