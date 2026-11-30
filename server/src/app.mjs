/*
Express app setup.
Creates the server app and wires everything in order:
hides the "X-Powered-By: Express" header, reads JSON request bodies (max 10kb),
and reads cookies so the login token can be found.
Routes: GET /health (to check the server is up) and /auth (signup and login).
Any unknown route gets a 404 NOT_FOUND JSON response.
The error handler goes last so it catches errors from every route above it.
The auth service is passed in, so tests can create the app with a fake one.
*/

import express from 'express';
import cookieParser from 'cookie-parser';
import { createAuthRouter } from './routes/auth.mjs';
import { errorHandler } from './middleware/error-handler.mjs';
import { parseOrigins, originCheck } from './middleware/origin-check.mjs';
import { createGamesRouter } from './routes/games.mjs';
import { createAnalysisRouter } from './routes/analysis.mjs';

export function createApp({ auth, chesscom, analyses, allowedOrigins = parseOrigins(process.env.CLIENT_ORIGINS) }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use(originCheck(allowedOrigins))

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', createAuthRouter({ auth }));
  app.use('/games', createGamesRouter({ chesscom }));
  app.use(createAnalysisRouter({ chesscom, analyses }));

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler);
  return app;
}