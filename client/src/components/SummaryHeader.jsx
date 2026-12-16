/*
Game summary header (frontend), the card at the top of the analysis page.
Shows four tiles: moves the user played, blunders (red if any), mistakes (orange if any),
and average loss per move in pawns.
The heading says "A clean game" when there are no blunders or mistakes,
otherwise "Your game at a glance".
Below the tiles it shows the biggest swing (which move and roughly how many pawns it lost)
with a "Show me" button that jumps the board to that move, and the most common
mistake theme in readable form (e.g. "hung-piece" becomes "Hung piece").
pretty turns theme ids into readable text: dashes become spaces and the first letter is capitalised.
*/

import { Card } from './ui';

const pretty = (t) => (t ? t.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : null);

function Tile({ label, value, tone }) {
  const color = { bad: 'text-bad', warn: 'text-warn' }[tone] ?? 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3 text-center">
      <div className={`font-serif text-3xl font-bold ${color}`}>{value}</div>
      <div className="mt-1 text-xs text-muted">{label}</div>
    </div>
  );
}

export default function SummaryHeader({ summary, onJump }) {
  const { moveCount, blunders, mistakes, avgLossCp, biggest, topTheme } = summary;
  return (
    <Card className="p-5">
      <h2 className="text-xl">{blunders + mistakes === 0 ? 'A clean game' : 'Your game at a glance'}</h2>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Moves you played" value={moveCount} />
        <Tile label="Blunders" value={blunders} tone={blunders ? 'bad' : undefined} />
        <Tile label="Mistakes" value={mistakes} tone={mistakes ? 'warn' : undefined} />
        <Tile label="Avg. loss per move (pawns)" value={avgLossCp == null ? '—' : (avgLossCp / 100).toFixed(1)} />
      </div>
      <div className="mt-4 space-y-1 text-sm text-muted">
        {biggest && (
          <p>
            Biggest swing: move {Math.floor(biggest.index / 2) + 1} ({biggest.san}), about {(biggest.lossCp / 100).toFixed(1)} pawns.
            <button className="ml-2 text-accent hover:underline" onClick={() => onJump(biggest.index)}>Show me</button>
          </p>
        )}
        {topTheme && <p>Most common theme: {pretty(topTheme)}</p>}
        {blunders + mistakes === 0 && <p>No mistakes big enough to flag in this game.</p>}
      </div>
    </Card>
  );
}