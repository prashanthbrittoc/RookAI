/*
Hallucination check for AI explanations.
Finds anything in the AI's text that looks like a chess move (e.g. Nf3, Bxe5, exd5, O-O)
and returns the ones that are NOT among the moves the AI was given: the move played,
the engine's best move, and the opponent's best reply.
Check (+) and mate (#) symbols are ignored when comparing.
Simple pawn moves like "e4" aren't checked, because the same text is often just a square name.
Used by the scorecard and model comparison scripts to catch made-up moves.
*/

const MOVE_RE = /\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])[+#]?/g;

const strip = (s) => s.replace(/[+#]/g, '');

export function findUnknownMoves(text, facts) {
  const allowed = new Set([facts.played, facts.best, facts.opponentReply].filter(Boolean).map(strip));
  const mentioned = (text.match(MOVE_RE) || []).map(strip);
  return [...new Set(mentioned)].filter((mv) => !allowed.has(mv));
}