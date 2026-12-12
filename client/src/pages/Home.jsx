/*
Home page (frontend).
The main screen: a heading, a Chess.com username search box, and the free-plan quota badge.
On search it trims the username, remembers which name was searched, and fetches that user's
recent games with useGames.
Below the form it shows one of four states:
loading: a spinner with "Fetching games from Chess.com…";
error: the error message and a "Try again" button that repeats the same search;
no games: "No recent games found for <username>";
games found: a grid of game cards (1, 2 or 3 columns depending on screen width),
each with an option to analyse that game.
aria-live tells screen readers when the results area changes.
*/

import { useState } from 'react';
import { useGames } from '../hooks/useGames';
import { useUsage } from '../hooks/useUsage';
import { Button, Card, Input, Spinner } from '../components/ui';
import GameCard from '../components/GameCard';
import QuotaBadge from '../components/QuotaBadge';

export default function Home() {
  const [username, setUsername] = useState('');
  const [searched, setSearched] = useState('');
  const { status, games, error, search } = useGames();
  const quota = useUsage();

  function onSearch(e) {
    e.preventDefault();
    const name = username.trim();
    if (!name) return;
    setSearched(name);
    search(name);
  }

  return (
    <>
      <section className="mx-auto max-w-3xl pt-2 text-center">
        <h1 className="text-4xl sm:text-5xl">Learn from your own games.</h1>
        <p className="mt-3 text-muted">Enter your Chess.com username for plain-English coaching on your mistakes.</p>
        <form className="mt-8 flex items-start justify-center gap-3" onSubmit={onSearch}>
          <Input id="username" aria-label="Chess.com username" placeholder="Enter your username…" className="w-full max-w-sm"
                 value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
          <Button type="submit" disabled={!username.trim()}>Search</Button>
        </form>
        <div className="mt-4"><QuotaBadge quota={quota} /></div>
      </section>

      <section className="mt-12" aria-live="polite">
        {status === 'loading' && (
          <div className="flex items-center justify-center gap-3 text-muted"><Spinner /> Fetching games from Chess.com…</div>
        )}
        {status === 'error' && (
          <Card className="mx-auto max-w-lg text-center">
            <p role="alert" className="text-bad">{error.message}</p>
            <Button variant="outline" className="mt-4" onClick={() => search(searched)}>Try again</Button>
          </Card>
        )}
        {status === 'success' && games.length === 0 && (
          <p className="text-center text-muted">No recent games found for <strong>{searched}</strong>.</p>
        )}
        {status === 'success' && games.length > 0 && (
          <>
            <p className="text-lg font-semibold text-muted">Showing {games.length} games for {searched}…</p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((g) => <GameCard key={`${g.archive}-${g.id}`} game={g} username={searched} />)}
            </div>
          </>
        )}
      </section>
    </>
  );
}