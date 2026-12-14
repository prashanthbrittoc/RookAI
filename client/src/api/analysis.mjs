/*
Analysis view model (frontend).
toAnalysisVM turns the server's analysis into the shape the game viewer uses.
moves: the game's moves in SAN, one per ply (for replaying on the board).
evals: the per-move evaluations (for an eval graph).
color: the side the user played, as "white" or "black".
mistakes: each mistake joined with its coaching text by ply number, combining the board data
(position, move played, best move, how much it lost, label) with the explanation
(title, explanation, tip, theme). The text fields are null when that explanation failed
(a partial result), so the viewer can still show the mistake on the board.
index is the mistake's position in the moves list (ply 1 is index 0).
In development it warns in the console if a mistake's move doesn't match the move at that ply,
to catch numbering bugs early.
*/

const PLY_BASE=1
const normalizeColor = (c) => (String(c ?? '').toLowerCase().startsWith('b') ? 'black' : 'white');

// Joins `mistakes` (positions, moves, loss) with `items` (the coaching text) by ply.
export function toAnalysisVM(raw) {
  const moves = (raw.moves ?? []).map((m) => m.played);            // SAN per ply; ply is 1-based
  const items = new Map((raw.items ?? []).map((it) => [it.ply, it]));
  const mistakes = (raw.mistakes ?? []).map((m) => {
    const it = items.get(m.ply) ?? {};                             // an explanation may be missing (partial result)
    const index = m.ply - 1;
    if (import.meta.env.DEV && it.played && moves[index] !== it.played) {
      console.warn('mistake/move mismatch', { ply: m.ply, expected: it.played, found: moves[index] });
    }
    return {
      ply: m.ply, index, san: moves[index] ?? it.played ?? null,
      label: m.label, lossCp: m.loss,
      fenBefore: m.fenBefore, playedUci: m.playedUci, bestUci: m.bestUci,
      title: it.title ?? null, explanation: it.explanation ?? null, tip: it.tip ?? null, theme: it.theme ?? null,
    };
  });
  return { moves, evals: raw.moves ?? [], color: normalizeColor(raw.color), level: raw.level ?? null, mistakes };
}