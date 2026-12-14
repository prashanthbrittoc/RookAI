/*
Mistake panel (frontend), the coaching note shown next to the board.
When a mistake is selected it shows:
a coloured label badge (blunder, mistake or inaccuracy);
the move played and roughly how many pawns it lost;
the AI's title (or "<move> was a <label>" if there isn't one);
the explanation, or a short note if it couldn't be generated (partial result);
the better move, and the tip in a highlighted box.
When no mistake is selected it tells the user to click a marked move (●) or use the buttons.
Previous and Next buttons jump between mistakes, and are disabled at the first and last one.
*/

import { Badge, Button, Card } from './ui';

const TONE = { blunder: 'bad', mistake: 'warn', inaccuracy: 'neutral' };

export default function MistakePanel({ mistake, bestSan, hasPrev, hasNext, onPrev, onNext }) {
  return (
    <Card className="space-y-3">
      {mistake ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TONE[mistake.label] ?? 'warn'} className="capitalize">{mistake.label}</Badge>
            <span className="text-sm text-muted">
              You played {mistake.san}
              {mistake.lossCp != null && ` · about ${(mistake.lossCp / 100).toFixed(1)} pawns lost`}
            </span>
          </div>
          <h3 className="text-xl leading-snug">{mistake.title ?? `${mistake.san} was a ${mistake.label}`}</h3>
          {mistake.explanation
            ? <p>{mistake.explanation}</p>
            : <p className="text-sm text-muted">The explanation couldn't be generated for this move.</p>}
          {bestSan && <p className="text-sm"><span className="text-muted">Better: </span><strong>{bestSan}</strong></p>}
          {mistake.tip && <p className="rounded-xl bg-accent-soft px-4 py-3 text-sm">💡 {mistake.tip}</p>}
        </>
      ) : (
        <p className="text-sm text-muted">Select a marked move (●) in the list, or use the buttons below, to read the coaching note for it.</p>
      )}
      <div className="flex gap-2 pt-1">
        <Button variant="outline" className="py-2 text-sm" onClick={onPrev} disabled={!hasPrev}>← Previous mistake</Button>
        <Button variant="outline" className="py-2 text-sm" onClick={onNext} disabled={!hasNext}>Next mistake →</Button>
      </div>
    </Card>
  );
}