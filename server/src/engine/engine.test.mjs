import { Engine, EngineError } from './engine.mjs';

const FAKE = new URL('../test/fake-uci.mjs', import.meta.url).pathname;
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const fake = (mode) => new Engine(process.execPath, [FAKE, mode]);

test('parses a normal evaluation', async () => {
  const e = fake('ok');
  await e.init();
  expect(await e.evaluate(START, 1)).toEqual({ bestMove: 'e2e4', score: { type: 'cp', value: 20 } });
  e.quit();
});

test('a missing binary rejects with EngineError instead of crashing', async () => {
  const e = new Engine('definitely-not-a-real-binary');
  await expect(e.init()).rejects.toBeInstanceOf(EngineError);
});

test('an engine that dies mid-evaluation rejects instead of hanging', async () => {
  const e = fake('crash');
  await e.init();
  await expect(e.evaluate(START, 1)).rejects.toMatchObject({ name: 'EngineError' });
});

test('kill() rejects a hung evaluation with a timeout error', async () => {
  const e = fake('hang');
  await e.init();
  const pending = e.evaluate(START, 1);
  setTimeout(() => e.kill(), 50);
  await expect(pending).rejects.toThrow('Analysis timed out');
});

test('calling a dead engine rejects immediately', async () => {
  const e = fake('crash');
  await e.init();
  await e.evaluate(START, 1).catch(() => {});
  await expect(e.evaluate(START, 1)).rejects.toBeInstanceOf(EngineError);
});