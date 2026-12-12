/*
Games API calls (frontend).
toGameVM converts a game from the server into the shape the UI uses (id, archive, colour,
opponent, opponent rating, result, time class, date). It's the only place that knows the
server's field names, so a backend rename only needs fixing here. It accepts several possible
date fields, handles timestamps in seconds or milliseconds, and uses null for an invalid date.
resultKind sorts any result word into win, loss, draw or unknown, for colouring the game list.
fetchGames gets a username's recent games (cancellable) and converts each one.
analyzeGame asks the server to analyse one game and returns the job id to poll.
getUsage gets the user's free-plan quota (used, remaining, reset time).
getJob checks an analysis job's status.
*/

import { api } from './client';

// The ONE place that knows the server's game shape. Fix field names here after Block 1.
export function toGameVM(raw) {
  const when = raw.endTime ?? raw.endedAt ?? raw.playedAt ?? raw.date ?? null;
  const date = when == null ? null : new Date(typeof when === 'number' && when < 1e12 ? when * 1000 : when);
  return {
    id: raw.id ?? raw.gameId ?? null,
    archive: raw.archive ?? null,
    color: raw.color ?? null,                                  // 'white' | 'black'
    opponent: raw.opponent ?? 'Unknown',
    opponentRating: raw.opponentRating ?? null,
    result: raw.result ?? null,
    timeClass: raw.timeClass ?? null,
    date: date && !Number.isNaN(date.getTime()) ? date : null,
  };
}

const LOSS = new Set(['loss', 'lost', 'lose', 'checkmated', 'resigned', 'timeout', 'abandoned']);
const DRAW = new Set(['draw', 'drawn', 'agreed', 'stalemate', 'repetition', 'insufficient', '50move', 'timevsinsufficient']);

export function resultKind(result) {
  const r = String(result ?? '').toLowerCase();
  if (r === 'win' || r === 'won') return 'win';
  if (LOSS.has(r)) return 'loss';
  if (DRAW.has(r)) return 'draw';
  return 'unknown';
}

export const fetchGames = (username, signal) =>
  api(`/games?username=${encodeURIComponent(username)}`, { signal }).then((d) => (d.games ?? d).map(toGameVM));

export const analyzeGame = ({ username, gameId, archive }) =>
  api('/analyze', { method: 'POST', body: { username, gameId, archive } });

export const getUsage = (signal) => api('/usage', { signal }).then((d) => d.quota ?? d);
export const getJob = (id, signal) => api(`/jobs/${id}`, { signal });