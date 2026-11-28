/*
Engine factory.
Starts a Stockfish engine and waits until it's ready to use.
By default it runs the "stockfish" command. Set ENGINE_CMD (and optionally ENGINE_ARGS,
separated by spaces) in .env to use a different engine path or extra arguments,
e.g. a local Stockfish binary on your laptop vs the one installed on the server.
*/

import { Engine } from './engine.mjs'
import 'dotenv/config'

export async function createEngine() {
  const engine = process.env.ENGINE_CMD
    ? new Engine(process.env.ENGINE_CMD, (process.env.ENGINE_ARGS || '').split(' ').filter(Boolean))
    : new Engine('stockfish')
  await engine.init();
  return engine;
}