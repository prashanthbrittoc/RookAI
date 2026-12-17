/*
Game card (frontend), one per game in the search results.
Shows the opponent and their rating, a win/loss/draw badge (green, red or grey),
which colour the user played, the time control and the date.
The Analyze button asks the server to analyse this game. Whether the result is already
cached or newly queued, it then opens the analysis page and passes the server's first
response along, so that page can show something immediately.
If the request fails (quota used up, server busy, game not found), the server's message
is shown on the card. The button shows "Starting…" and ignores extra clicks while waiting.
*/

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { analyzeGame, resultKind } from '../api/games';
import { Badge, Button, Card } from './ui';

const TONE = { win: 'good', loss: 'bad', draw: 'neutral', unknown: 'neutral' };
const LABEL = { win: 'Win', loss: 'Loss', draw: 'Draw', unknown: '—' };
const fmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export default function GameCard({ game, username }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const kind = resultKind(game.result);

  async function onAnalyze() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await analyzeGame({ username, gameId: game.id, archive: game.archive });
      // 200 "done" (cached) or 202 "queued": either way the analysis page takes over
      navigate(`/analysis/${out.id}`, { state: { initial: out, request: { username, gameId: game.id, archive: game.archive } } });
      } catch (e) {
      setError(e);        // 429 quota, 503 busy, 404, 422: the server's own message is user-friendly
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-5 transition hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg leading-tight">vs {game.opponent}{game.opponentRating ? ` (${game.opponentRating})` : ''}</h2>
        <Badge tone={TONE[kind]}>{LABEL[kind]}</Badge>
      </div>
      <p className="text-sm text-muted">
        {game.color === 'black' ? '♚ Black' : game.color === 'white' ? '♔ White' : ''}
        {game.timeClass ? ` · ${game.timeClass}` : ''}
        {game.date ? ` · ${fmt.format(game.date)}` : ''}
      </p>
      {error && <p role="alert" className="text-sm text-bad">{error.message}</p>}
      <Button onClick={onAnalyze} disabled={busy} className="mt-1 self-start">{busy ? 'Starting…' : 'Analyze'}</Button>
    </Card>
  );
}