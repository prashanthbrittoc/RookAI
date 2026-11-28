/*
PGN parser.
Uses chess.js to read a PGN and turn it into a list of positions, one per move.
Each entry has the ply number, move number, which colour moved, the move in
SAN (e.g. Nf3) and UCI (e.g. g1f3, which the engine uses), and the board FEN before and after the move.
Throws "Invalid PGN" if the text is empty, can't be parsed, or has no moves.
*/

import { Chess } from "chess.js"

function getPositions(pgn) {

    if (!pgn || !pgn.trim()) throw new Error("Invalid PGN")

    const chess = new Chess()

    try {
        chess.loadPgn(pgn)
    }
    catch (err)
    {
        throw new Error("Invalid PGN")
    }

    const moves = chess.history({verbose: true})

    if (moves.length == 0) throw new Error("Invalid PGN")

    return moves.map((m,i) => ({
        ply: i+1,
        moveNumber: Math.floor(i/2) + 1,
        color: m.color,
        san: m.san,
        uci: m.from + m.to + (m.promotion || ''),
        fenBefore: m.before,
        fenAfter: m.after
    }))
}

export { getPositions }