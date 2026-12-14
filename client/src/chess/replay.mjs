/*
Game timeline builder (frontend, for the board viewer).
buildTimeline replays a list of moves in SAN (e.g. "e4", "Nf3") from the starting position
and returns one step per position: steps[0] is the start, steps[n] is the position after n moves.
Each step has the move in SAN, the board FEN after it, and the from and to squares
(for highlighting the last move on the board).
If a move can't be played (bad data), it stops there and returns the steps so far
instead of crashing the viewer.
*/

import { Chess } from 'chess.js';

// Replays SAN moves into one step per ply. steps[0] is the start position; steps[n] is the position after n plies.
export function buildTimeline(moves) {
  const chess = new Chess();
  const steps = [{ index: -1, san: null, fen: chess.fen(), from: null, to: null }];
  for (let i = 0; i < moves.length; i++) {
    let m;
    try { m = chess.move(moves[i]); } catch { break; }    // stop at the first move we can't replay
    steps.push({ index: i, san: m.san, fen: m.after, from: m.from, to: m.to });
  }
  return steps;
}

// "c4f7" in a given position becomes "Bxf7+"; null if it can't be played.
export function uciToSan(fen, uci) {
  try {
    const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return m.san;
  } catch { return null; }
}