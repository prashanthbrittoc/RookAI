/*
Chess.com error type.
ChessComError is thrown whenever something goes wrong talking to the Chess.com API.
Each error has a code, and the code sets the HTTP status sent to the user:
INVALID_USERNAME → 400, USER_NOT_FOUND / GAME_NOT_FOUND → 404, RATE_LIMITED → 429,
UPSTREAM (Chess.com itself failed) → 502, TIMEOUT → 504, anything else → 500.
The error handler reads code and httpStatus to build the JSON error response.
*/

const STATUS = { INVALID_USERNAME: 400, USER_NOT_FOUND: 404, GAME_NOT_FOUND: 404, RATE_LIMITED: 429, UPSTREAM: 502, TIMEOUT: 504 };

export class ChessComError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ChessComError';
    this.code = code;
    this.httpStatus = STATUS[code] ?? 500;
  }
}