/*
Express error handler (the last middleware in the app).
Catches any error thrown in a route and turns it into a clean JSON response
in the same { error: { code, message } } shape every time:
Zod validation errors → 400 with which field failed and why;
HttpError and ChessComError → their own status code and message;
invalid JSON in the request body → 400 BAD_JSON;
body too large → 413 BODY_TOO_LARGE.
Anything else is logged on the server and the client only sees a generic 500
"Something went wrong", so internal details never leak.
If a response has already started sending, it hands the error to Express's default handler.
*/

import { ZodError } from 'zod';
import { HttpError } from '../utils/http-error.mjs';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      },
    });
  }

  if (err.name === 'EngineError') {
  console.error(err);
    return res.status(503).json({ error: { code: 'ENGINE_FAILED', message: 'The analysis engine failed. Please try again.' } });
  }
  
  // HttpError and ChessComError both carry code + status
  const status = err.status ?? err.httpStatus ?? 500;
  if (err instanceof HttpError || err.name === 'ChessComError') {
    return res.status(status).json({error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) },});
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Request body is not valid JSON' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'BODY_TOO_LARGE', message: 'Request body too large' } });
  }

  console.error(err); // the real error goes to the log, never to the client
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}