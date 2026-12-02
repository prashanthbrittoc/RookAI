/*
HTTP error helpers.
HttpError is a custom error with an HTTP status and an error code,
e.g. throw new HttpError(401, 'INVALID_CREDENTIALS', 'Wrong email or password').
The error handler sends its status, code and message to the client.
asyncHandler wraps an async route so any error thrown inside it (Zod, HttpError, anything)
is passed to next(err) and reaches the error handler, instead of crashing or hanging the request.
Express 4 needs this. Express 5 does it automatically, so it's harmless there.
*/

export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Express 4 does not catch rejected promises in handlers. Express 5 does; this is harmless there.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);