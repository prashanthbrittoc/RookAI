import { expect, test } from 'vitest';
import { summarize } from './summary';

const vm = {
  color: 'white',
  evals: [
    { ply: 1, color: 'w', loss: 0 }, { ply: 2, color: 'b', loss: 500 },
    { ply: 3, color: 'w', loss: 40 }, { ply: 4, color: 'b', loss: 0 },
    { ply: 5, color: 'w', loss: 200 },
  ],
  mistakes: [
    { index: 4, label: 'blunder', lossCp: 300, theme: 'opening' },
    { index: 2, label: 'mistake', lossCp: 150, theme: 'opening' },
    { index: 0, label: 'mistake', lossCp: 120, theme: 'tactics' },
  ],
};

test('counts, average loss over my moves only, biggest swing and most common theme', () => {
  const s = summarize(vm);
  expect(s).toMatchObject({ moveCount: 3, blunders: 1, mistakes: 2, avgLossCp: 80, topTheme: 'opening' });
  expect(s.biggest.index).toBe(4);
});
test('playing Black uses only Black plies', () => {
  expect(summarize({ ...vm, color: 'black' })).toMatchObject({ moveCount: 2, avgLossCp: 250 });
});
test('a clean game and empty data do not crash', () => {
  expect(summarize({ color: 'white', evals: [], mistakes: [] })).toMatchObject({ avgLossCp: null, biggest: null, topTheme: null, blunders: 0 });
});