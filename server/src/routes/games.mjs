import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/http-error.mjs';
import { requireAuth } from '../middleware/require-auth.mjs';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(30).default(20),
});

export function createGamesRouter({ chesscom, limiters}) {
  const r = Router();
  r.use(requireAuth, limiters.games);

  r.get('/:username', asyncHandler(async (req, res) => {
    const { limit } = querySchema.parse(req.query);
    const games = await chesscom.getRecentGames(req.params.username, { limit }); // the service validates the username
    // The list never carries PGNs: they're large, and the server re-fetches the PGN when you analyze a game
    res.json({ games: games.map(({ pgn, ...g }) => g) });
  }));

  return r;
}