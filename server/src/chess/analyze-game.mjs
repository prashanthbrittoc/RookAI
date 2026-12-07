/*
Core game analysis.
Takes a PGN and runs Stockfish on every position in the game, from the start position
to the final one. For each move it records the move played, the engine's best move,
the evaluation before and after, how much the move lost (in centipawns),
and the opponent's best reply.
Returns the full move-by-move list plus the top mistakes for the user's colour.
Used by the batch scripts and by the main analysis service.
*/

import { getPositions } from './pgn.mjs'
import { scoreToCp, moveLoss } from './score.mjs'
import { pickTopMistakes } from './classify.mjs'

export async function analyzeGame(engine, pgn, { depth=10, color=null, onProgress}  = {}) {
    const positions = getPositions(pgn)
    const fens = [positions[0].fenBefore, ...positions.map(p => p.fenAfter)]

    const evals = []
    for (let i=0; i<fens.length; i++)
    {
        const r = await engine.evaluate(fens[i], depth)
        evals.push({cp: r.score ? scoreToCp(r.score) : -1000, bestMove: r.bestMove})
        onProgress?.({ stage: 'engine', done: i + 1, total: positions.length })
    }

    const moves = positions.map((p,i) => ({
        ply: p.ply,
        moveNumber: p.moveNumber,
        color: p.color,
        played: p.san,
        playedUci: p.uci,
        bestUci: evals[i].bestMove,
        fenBefore: p.fenBefore,
        fenAfter: p.fenAfter,
        beforeCp: evals[i].cp,
        afterCp: -evals[i+1].cp,
        loss: moveLoss(evals[i].cp,evals[i+1].cp),
        replyUci: evals[i+1].bestMove
    }))

    return { moves, topMistakes: pickTopMistakes(moves,{ color }) }
}