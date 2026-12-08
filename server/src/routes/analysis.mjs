/*
Analysis routes (login required for both).
POST /analyze takes a Chess.com username, game ID and archive month, and checks them with Zod.
The server then fetches the game's PGN from Chess.com itself, works out the explanation level
from the player's rating, and runs the analysis (cached or fresh).
The response has the analysis ID, whether it came from the cache, whether it's partial
(some explanations failed), the game info (without the PGN or URL) and the analysis.
GET /analysis/:id returns a saved analysis by its ID. IDs that aren't a 64-character hash
are rejected straight away without touching the database.
toPublicAnalysis sends the client only what it needs to show the analysis.
Cost, tokens, model and prompt details stay on the server.
requireAuth is added to each route instead of the whole router, so unknown URLs
still get a 404 instead of a 401.
*/

import { Router } from 'express';
import { asyncHandler, HttpError } from '../utils/http-error.mjs';
import { requireAuth } from '../middleware/require-auth.mjs';
import { analyzeSchema } from '../validation/analysis.mjs';
import { levelBand } from '../llm/level.mjs';

const ID_RE = /^[a-f0-9]{64}$/;

// Only what the client needs. Cost, tokens and internals stay on the server.
export function toPublicAnalysis(doc) {
  return {
    id: doc.cacheKey, color: doc.color, level: doc.level, depth: doc.depth,
    moves: doc.moves, mistakes: doc.mistakes, items: doc.items,
  };
}

export function createAnalysisRouter({ chesscom, analyses, quota, limiters }) {
  const r = Router();
  // requireAuth is per route, not r.use(): this router sits at the app root, so r.use would also
  // run for unknown URLs and turn their 404 into a 401.

  r.post('/analyze', requireAuth, limiters.analyze, asyncHandler(async (req, res) => {
    const { username, gameId, archive } = analyzeSchema.parse(req.body);

    const game = await chesscom.getGameById(username, gameId, archive); // the server fetches the PGN
    const level = levelBand(game.myRating);                             // the server decides the level
    const out = await analyses.request({ pgn: game.pgn, color: game.color, level, userId: req.user.id });
    const { pgn, url, ...gameInfo } = game;
    const quotaStatus = await quota?.status(req.user.id);

    if (out.status === 'done') {
      return res.json({ status: 'done', id: out.id, cached: true, game: gameInfo, analysis: toPublicAnalysis(out.analysis), quota: quotaStatus });
    }

    res.status(202).location(`/jobs/${out.id}`).json({ status: out.status, id: out.id, game: gameInfo, quota: quotaStatus });

  }));

  r.get('/analysis/:id', requireAuth, asyncHandler(async (req, res) => {
    const notFound = new HttpError(404, 'ANALYSIS_NOT_FOUND', 'Analysis not found');
    if (!ID_RE.test(req.params.id)) throw notFound;   // reject junk before it reaches the database
    const doc = await analyses.find(req.params.id);
    if (!doc) throw notFound;
    res.json({ analysis: toPublicAnalysis(doc) });
  }));

  r.get('/jobs/:id', requireAuth, limiters.jobs, asyncHandler(async (req, res) => {
    const out = await analyses.jobStatus(req.params.id);
    if (!out) throw new HttpError(404, 'JOB_NOT_FOUND', 'No such analysis job (it may have expired). Start a new analysis.');
    const { analysis, ...rest } = out;
    res.json({ ...rest, ...(analysis ? { analysis: toPublicAnalysis(analysis) } : {}) });
  }));

  r.get('/usage', requireAuth, limiters.games, asyncHandler(async (req, res) => {
    res.json({ quota: await quota.status(req.user.id) });
  }));

  return r;
}