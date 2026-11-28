/*
Mistake classification.
classifyLoss labels a move by how much it lost: 200+ centipawns is a blunder,
100+ is a mistake, 50+ is an inaccuracy, anything less is ok.
pickTopMistakes chooses which moves are worth explaining to the user:
only the user's colour, only moves that lost at least 80 centipawns,
and it skips moves where the game was already lost (below -6 pawns)
or still clearly winning afterwards (above +6 pawns), since those don't teach much.
It keeps the 7 biggest mistakes, puts them back in game order and adds a label to each.
*/

export const thresholds = { inaccuracy: 50, mistake: 100, blunder: 200 }

export function classifyLoss(loss) {
    if (loss >= thresholds.blunder) return 'blunder'
    if (loss >= thresholds.mistake) return 'mistake'
    if (loss >= thresholds.inaccuracy) return 'inaccuracy'
    return 'ok'
}

export function pickTopMistakes(moves, {max=7, minLoss=80, color=null} = {}) {
    return moves
    .filter(m => color ? m.color === color : true)
    .filter(m => m.loss >= minLoss)
    .filter(m => m.beforeCp > -600)
    .filter(m => m.afterCp < 600)
    .sort((a,b) => b.loss - a.loss)
    .slice(0,max)
    .sort((a,b) => a.ply - b.ply)
    .map(m => ({...m, label: classifyLoss(m.loss)}))
}