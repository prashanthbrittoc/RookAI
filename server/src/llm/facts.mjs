/*
Builds the verified facts Claude is allowed to use.
buildFacts takes one mistake and works out, with chess.js: who played, the move number,
the label, roughly how many pawns were lost, the move played, the better move, and the
opponent's strongest reply. For each of those moves it records which piece moved, what it
captured, and whether it gives check or checkmate. It also includes an ASCII board of the
position before the move.
describeMove plays a UCI move (e.g. g1f3) on a position and returns those details,
or null if the move is missing or illegal.
uciToSan converts a UCI move into normal notation (e.g. g1f3 → Nf3).
themeOf picks the mistake type that decides which hint Claude gets, checked in this order:
allowed mate, missed mate, hung piece, missed capture, opening (moves 1-8), blunder, general.
*/

import { Chess } from "chess.js"

export function uciToSan(fen, uci)
{
    if (!uci || uci === '(none)') return null
    
    try {
        const chess = new Chess(fen)
        const move = chess.move({
            from: uci.slice(0,2),
            to: uci.slice(2,4),
            promotion: uci[4]
        })
        return move.san
    } 
    catch {
        return null
    }
}

export function buildFacts(m) {
  const played = describeMove(m.fenBefore, m.playedUci);
  const best = describeMove(m.fenBefore, m.bestUci);
  const reply = describeMove(m.fenAfter, m.replyUci);

  const facts = {
    player: m.color === 'w' ? 'White' : 'Black',
    moveNumber: m.moveNumber,
    label: m.label,
    pawnsLost: Math.round(m.loss / 100),
    played: m.played,
    playedPiece: played?.piece ?? null,
    best: best?.san ?? null,
    bestPiece: best?.piece ?? null,
    bestCaptures: best?.captures ?? null,
    bestGivesCheck: best?.givesCheck ?? false,
    bestIsMate: best?.isMate??false,
    opponentReply: reply?.san ?? null,
    replyPiece: reply?.piece ?? null,
    replyCaptures: reply?.captures ?? null,
    replyGivesCheck: reply?.givesCheck ?? false,
    replyIsMate: reply?.isMate ?? false,
    board: new Chess(m.fenBefore).ascii(),
  }

  facts.theme = themeOf(facts)
  return facts
}

const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'}

export function describeMove(fen, uci) {

    if (!uci || uci == '(none)') return null
    try {
        const chess = new Chess(fen)
        const m = chess.move({ from: uci.slice(0,2), to: uci.slice(2,4), promotion: uci[4]})
        return {
            san: m.san,
            piece: PIECE[m.piece],
            captures: m.captured? PIECE[m.captured]: null,
            givesCheck: chess.isCheck(),
            isMate: chess.isCheckmate(),
        }
    } catch {
        return null
    }
}

export function themeOf(f) {
  if (f.replyIsMate) return 'allowed-mate'
  if (f.bestIsMate) return 'missed-mate'
  if (f.replyCaptures && f.replyCaptures !== 'pawn') return 'hung-piece'
  if (f.bestCaptures && f.bestCaptures !== 'pawn') return 'missed-capture'
  if (f.moveNumber <= 8) return 'opening'
  if (f.cpLoss >= 300) return 'blunder'
  return 'general'
}