/*
Score helpers.
scoreToCp converts the engine's score into centipawns (1 pawn = 100).
Mate scores become +1000 or -1000, and every score is capped at ±1000,
so a huge advantage and a forced mate count about the same.
moveLoss works out how much evaluation a move gave away. The engine always scores
from the side to move's point of view, so the score after the move belongs to the opponent.
That's why the two values are added: before + afterRaw = before - (mover's score after).
Loss is never below 0.
*/

const CAP = 1000

export function scoreToCp(score)
{
    let cp

    if (score.type === "mate") cp = score.value > 0 ? CAP : -CAP
    else cp = score.value

    return Math.max(-CAP, Math.min(CAP,cp))
}

export function moveLoss(beforeCp, afterRawCp)
{
    return Math.max(0, beforeCp+afterRawCp)
}