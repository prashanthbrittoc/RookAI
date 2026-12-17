/*
Game viewer (frontend).
Shows the analysed game on a chessboard you can step through, next to a move list.
The board is drawn from the user's side, can't be dragged, and highlights the last move's
from and to squares.
Navigation: start, previous, next and end buttons, plus the arrow keys and Home/End
(ignored while typing in a text box).
The move list shows moves in pairs (White, Black) with move numbers. Clicking a move
jumps to that position, the current move is highlighted and scrolled into view, and moves
that were mistakes get a coloured dot (red for blunder, orange for mistake, amber for inaccuracy).
Above the list it shows the current move, e.g. "Move 14… Nf6 · blunder".
The explanation panel for each mistake will go below the move list.
*/

import { useEffect, useMemo, useRef, useState } from 'react';
import { Chessboard } from 'react-chessboard';
import { buildTimeline } from '../chess/replay';
import { Button, Card } from './ui';
import { uciToSan } from '../chess/replay.mjs';
import MistakePanel from './MistakePanel';
import SummaryHeader from './SummaryHeader';
import { summarize } from '../chess/summary.mjs';

const MARK = { blunder: 'text-bad', mistake: 'text-warn', inaccuracy: 'text-amber-500' };
const clamp = (n, last) => Math.max(0, Math.min(last, n));
const HIGHLIGHT = 'rgba(239, 112, 112, 0.35)';


export default function GameViewer({ vm }) {
  const steps = useMemo(() => buildTimeline(vm.moves), [vm.moves]);
  const marks = useMemo(() => new Map(vm.mistakes.map((m) => [m.index, m])), [vm.mistakes]);
  const summary = useMemo(() => summarize(vm), [vm]);
  const last = steps.length - 1;
  const [step, setStep] = useState(0);          // 0 = start position, n = after n plies
  const activeRef = useRef(null);

  useEffect(() => {
    function onKey(e) {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') setStep((s) => clamp(s + 1, last));
      else if (e.key === 'ArrowLeft') setStep((s) => clamp(s - 1, last));
      else if (e.key === 'Home') setStep(0);
      else if (e.key === 'End') setStep(last);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last]);

  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest' }); }, [step]);

  const cur = steps[step];
  const squareStyles = cur.from ? { [cur.from]: { backgroundColor: HIGHLIGHT }, [cur.to]: { backgroundColor: HIGHLIGHT } } : {};
  const pairs = [];
  for (let i = 0; i < last; i += 2) pairs.push(i);         // i = zero-based index of White's move

  function MoveButton({ i }) {
    const s = steps[i + 1];
    if (!s) return <span />;
    const mark = marks.get(i);
    const active = step === i + 1;
    return (
      <button
        ref={active ? activeRef : null}
        onClick={() => setStep(i + 1)}
        aria-current={active ? 'step' : undefined}
        className={`flex items-center gap-1 rounded-md px-2 py-1 text-left transition ${active ? 'bg-accent text-white' : 'hover:bg-accent-soft'}`}
      >
        {s.san}
        {mark && <span className={active ? 'text-white' : MARK[mark.label] ?? 'text-warn'} title={mark.label} aria-label={mark.label}>●</span>}
      </button>
    );
  }

  const here = marks.get(cur.index);
  const sortedIdx = useMemo(() => vm.mistakes.map((m) => m.index).sort((a, b) => a - b), [vm.mistakes]);
  const prevIdx = [...sortedIdx].reverse().find((i) => i < cur.index);
  const nextIdx = sortedIdx.find((i) => i > cur.index);
  const bestSan = here ? uciToSan(here.fenBefore, here.bestUci) : null;
  return (
    <div className='space-y-6'>
      <SummaryHeader summary={summary} onJump={(i) => setStep(i + 1)} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,560px)_1fr]">
        <div>
          <div className="w-full max-w-140">
            <Chessboard options={{ position: cur.fen, boardOrientation: vm.color, allowDragging: false, squareStyles }} />
          </div>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Button className='min-w-12' variant="outline" aria-label="Start" onClick={() => setStep(0)} disabled={step === 0}>⏮</Button>
            <Button className='min-w-12' variant="outline" aria-label="Previous move" onClick={() => setStep((s) => clamp(s - 1, last))} disabled={step === 0}>◀</Button>
            <Button className='min-w-12' variant="outline" aria-label="Next move" onClick={() => setStep((s) => clamp(s + 1, last))} disabled={step === last}>▶</Button>
            <Button className='min-w-12' variant="outline" aria-label="End" onClick={() => setStep(last)} disabled={step === last}>⏭</Button>
          </div>
          <p className="mt-2 text-center text-xs text-muted">Tip: use the ← → arrow keys</p>
        </div>

        <div className="space-y-4">
          <p className="text-sm text-muted" aria-live="polite">
            {step === 0 ? 'Start position' : `Move ${Math.floor(cur.index / 2) + 1}${cur.index % 2 === 0 ? '.' : '…'} ${cur.san}`}
            {here && <span className={`ml-2 font-medium capitalize ${MARK[here.label]}`}> {here.label}</span>}
          </p>
          <Card className="max-h-64 lg:max-h-120 overflow-y-auto p-3">
            {pairs.map((i) => (
              <div key={i} className="grid grid-cols-[2.5rem_1fr_1fr] items-center text-sm">
                <span className="text-muted">{i / 2 + 1}.</span>
                <MoveButton className='py-2 lg:py-1' i={i} />
                <MoveButton className='py-2 lg:py-1' i={i + 1} />
              </div>
            ))}
          </Card>
          <MistakePanel
          mistake={here}
          bestSan={bestSan}
          hasPrev={prevIdx !== undefined}
          hasNext={nextIdx !== undefined}
          onPrev={() => setStep(prevIdx + 1)}
          onNext={() => setStep(nextIdx + 1)}
          />

        </div>
      </div>
    </div>
  );
}