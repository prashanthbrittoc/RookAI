/*
Stockfish engine wrapper (crash-safe version).
Starts Stockfish as a separate process and talks to it with UCI text commands.
Output is split into lines and passed to whichever call is waiting.
init waits for Stockfish to confirm it's ready. evaluate sets up a position from a FEN,
searches to the given depth, and returns the best move and the last reported score.
If Stockfish can't start, crashes or exits, any waiting call is rejected with an EngineError
instead of hanging forever, and every later call fails straight away.
It listens for 'close' instead of 'exit' so a final answer that was already sent is never lost.
Writing to a dead process is ignored instead of crashing the server.
quit asks Stockfish to shut down normally. kill force-stops it (used for timeouts),
and any waiting call is rejected with "Analysis timed out".
*/

import { spawn } from 'child_process';

export class EngineError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EngineError';
  }
}

export class Engine {
  constructor(command = 'stockfish', args = []) {
    this.buffer = '';
    this.listener = null;       // receives each complete output line
    this.rejectPending = null;  // set while a call is waiting on the engine
    this.dead = null;           // set once the process has failed or exited
    this.killed = false;

    this.proc = spawn(command, args);
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk.toString();
      const lines = this.buffer.split('\n');
      this.buffer = lines.pop();
      for (const line of lines) this.listener?.(line.trim());
    });
    this.proc.stdin.on('error', () => {});   // writing to a dead process must not crash the server
    this.proc.on('error', (e) => this.die(new EngineError(`Could not run the engine: ${e.message}`)));
    // 'close' (not 'exit') fires after all output has been read, so a finished answer is never lost
    this.proc.on('close', (code, signal) =>
      this.die(new EngineError(this.killed ? 'Analysis timed out' : `Engine exited unexpectedly (code ${code}, signal ${signal})`)));
  }

  die(err) {
    if (this.dead) return;
    this.dead = err;
    this.listener = null;
    this.rejectPending?.(err);
    this.rejectPending = null;
  }

  send(cmd) {
    if (!this.dead) this.proc.stdin.write(cmd + '\n');
  }

  waitFor(prefix) {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(this.dead);
      this.rejectPending = reject;
      this.listener = (line) => {
        if (line.startsWith(prefix)) {
          this.listener = null;
          this.rejectPending = null;
          resolve(line);
        }
      };
    });
  }

  async init() {
    let p = this.waitFor('uciok');
    this.send('uci');
    await p;
    p = this.waitFor('readyok');
    this.send('isready');
    await p;
  }

  evaluate(fen, depth = 12) {
    return new Promise((resolve, reject) => {
      if (this.dead) return reject(this.dead);
      this.rejectPending = reject;
      let score = null;
      this.listener = (line) => {
        const s = line.match(/^info .*score (cp|mate) (-?\d+)/);
        if (s) score = { type: s[1], value: parseInt(s[2], 10) };
        const b = line.match(/^bestmove (\S+)/);
        if (b) {
          this.listener = null;
          this.rejectPending = null;
          resolve({ bestMove: b[1], score });
        }
      };
      this.send(`position fen ${fen}`);
      this.send(`go depth ${depth}`);
    });
  }

  quit() {
    this.send('quit');
  }

  kill() {                       // hard stop: pending calls reject with "Analysis timed out"
    this.killed = true;
    this.proc.kill('SIGKILL');
  }
}