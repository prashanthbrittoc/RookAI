/*
Job failure message parser.
When a queued analysis fails, BullMQ stores the error as text (the "failed reason").
parseFailure reads that text. If it's a JSON object with a code and message (an error
RookAI deliberately prepared for users, e.g. ANALYSIS_TIMEOUT), it returns that code and message.
Anything else (a crash, a stack trace, an internal error) is replaced with a generic
ANALYSIS_FAILED "Something went wrong analyzing this game." message,
so raw error details never reach the client.
*/

const GENERIC = { code: 'ANALYSIS_FAILED', message: 'Something went wrong analyzing this game.' };

export function parseFailure(reason) {
  try {
    const f = JSON.parse(reason);
    if (f?.code && f?.message) return { code: f.code, message: f.message };
  } catch { /* not our JSON: fall through */ }
  return GENERIC;   // raw error text never reaches the client
}