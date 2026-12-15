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
import helmet from 'helmet';
import cors from 'cors';
import { DEFAULT_LIMITS } from './config/limits.mjs';
import { createRateLimiters } from './middleware/rate-limits.mjs';
import "dotenv/config"

export function createApp({ auth, chesscom, analyses, allowedOrigins = parseOrigins(process.env.CLIENT_ORIGINS), limits = DEFAULT_LIMITS, quota }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));

  app.use(helmet());
  app.use(cors({
    origin: allowedOrigins,          // the same list as the Origin check; an empty list allows nobody
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,                     // browsers may cache the preflight answer for 10 minutes
  }));
  app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());
  app.use(originCheck(allowedOrigins))
  app.use((req, res, next) => {
    const secret = process.env.ORIGIN_SECRET;
    const fromVercel = secret && req.get('x-origin-secret') === secret;
    const ip = fromVercel ? req.get('x-vercel-proxied-for') : req.get('x-real-ip');
    if (ip) Object.defineProperty(req, 'ip', { value: ip.split(',').pop().trim() });
    next();
  });

  const limiters = createRateLimiters(limits)

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', createAuthRouter({ auth, limiters }));
  app.use('/games', createGamesRouter({ chesscom, limiters }));
  app.use(createAnalysisRouter({ chesscom, analyses, limiters, quota }));

  app.get('/debug/ip', (req, res) => res.json({
    ip: req.ip,
    viaVercel: req.get('x-origin-secret') === process.env.ORIGIN_SECRET,
    vff: req.get('x-vercel-forwarded-for') ?? null,
    vpf: req.get('x-vercel-proxied-for') ?? null,
    fwd: req.get('forwarded') ?? null,
  }));

  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler);
  return app;
}