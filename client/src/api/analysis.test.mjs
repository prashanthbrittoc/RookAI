import { expect, test } from 'vitest';
import { toAnalysisVM } from './analysis';

const SAN = ['e4', 'd6', 'd4', 'g6', 'Bc4', 'Bg7', 'Nf3', 'Bg4', 'Nc3'];
const RAW = {
  color: 'w', level: 'intermediate',
  moves: SAN.map((played, i) => ({ ply: i + 1, played, loss: 0 })),
  mistakes: [{ ply: 9, fenBefore: 'rn1qk1nr/ppp1ppbp/3p2p1/8/2BPP1b1/5N2/PPP2PPP/RNBQK2R w KQkq - 4 5', playedUci: 'b1c3', bestUci: 'c4f7', loss: 176, label: 'mistake' }],
  items: [{ ply: 9, played: 'Nc3', label: 'mistake', theme: 'opening', title: 'T', explanation: 'E', tip: 'P' }],
};

test('moves become a SAN list and mistakes join their coaching text by ply', () => {
  const vm = toAnalysisVM(RAW);
  expect(vm.moves).toEqual(SAN);
  expect(vm.mistakes[0]).toMatchObject({ ply: 9, index: 8, san: 'Nc3', label: 'mistake', lossCp: 176, bestUci: 'c4f7', title: 'T', explanation: 'E', tip: 'P', theme: 'opening' });
});
test('a mistake without an explanation (partial result) still maps, with nulls', () => {
  const vm = toAnalysisVM({ ...RAW, items: [] });
  expect(vm.mistakes[0]).toMatchObject({ san: 'Nc3', title: null, explanation: null, tip: null });
});
test('"w" and "b" become white and black', () => {
  expect(toAnalysisVM(RAW).color).toBe('white');
  expect(toAnalysisVM({ ...RAW, color: 'b' }).color).toBe('black');
});
test('missing fields give an empty view model, not a crash', () => {
  expect(toAnalysisVM({})).toMatchObject({ moves: [], mistakes: [], color: 'white' });
});