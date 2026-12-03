// A pretend UCI engine for tests. Mode: ok | crash | hang
import readline from 'readline';
const mode = process.argv[2] || 'ok';
readline.createInterface({ input: process.stdin }).on('line', (line) => {
  if (line === 'uci') console.log('uciok');
  else if (line === 'isready') console.log('readyok');
  else if (line.startsWith('go')) {
    if (mode === 'crash') process.exit(1);
    if (mode === 'hang') return;
    console.log('info depth 1 score cp 20');
    console.log('bestmove e2e4');
  } else if (line === 'quit') process.exit(0);
});