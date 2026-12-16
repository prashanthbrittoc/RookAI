/*
Game summary (frontend).
summarize works out the headline numbers for the game summary card:
moveCount: how many moves the user made (only their own colour);
avgLossCp: the average evaluation they lost per move, in centipawns (null if no moves);
blunders and mistakes: how many of each (inaccuracies aren't counted);
biggest: the single mistake that lost the most;
topTheme: the most common mistake type, e.g. "hung-piece", to tell the user
what to work on (null if no explanations came back).
*/

export function summarize(vm) {
  const side = vm.color === 'white' ? 'w' : 'b';
  const mine = vm.evals.filter((m) => m.color === side);            // only the player's own moves
  const avgLossCp = mine.length ? Math.round(mine.reduce((sum, m) => sum + (m.loss ?? 0), 0) / mine.length) : null;
  const count = (label) => vm.mistakes.filter((m) => m.label === label).length;
  const biggest = vm.mistakes.reduce((best, m) => (!best || m.lossCp > best.lossCp ? m : best), null);

  const themes = new Map();
  for (const m of vm.mistakes) if (m.theme) themes.set(m.theme, (themes.get(m.theme) ?? 0) + 1);
  const topTheme = [...themes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return { moveCount: mine.length, blunders: count('blunder'), mistakes: count('mistake'), avgLossCp, biggest, topTheme };
}