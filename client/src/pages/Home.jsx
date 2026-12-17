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
import { useGames } from '../hooks/useGames.mjs';
import { useUsage } from '../hooks/useUsage.mjs';
import { Button, Card, Input, Spinner } from '../components/ui';
import GameCard from '../components/GameCard';
import QuotaBadge from '../components/QuotaBadge';
import GameCardSkeleton from '../components/GameCardSkeleton';
import HowItWorks from '../components/HowItWorks';
import { useDocumentTitle } from '../hooks/useDocumentTitle.mjs';

export default function Home() {
  const [username, setUsername] = useState('');
  const [searched, setSearched] = useState('');
  const { status, games, error, search } = useGames();
  const quota = useUsage();
  useDocumentTitle()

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
        <h1 className="text-3xl sm:text-5xl">Learn from your own games.</h1>
        <p className="mt-3 text-muted">Enter your Chess.com username for plain-English coaching on your mistakes.</p>
        <form className="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:items-start sm:justify-center" onSubmit={onSearch}>
          <Input id="username" aria-label="Chess.com username" placeholder="Enter your username…" className="w-full sm:max-w-sm"
                 value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" />
          <Button className='w-full sm:w-auto' type="submit" disabled={!username.trim()}>Search</Button>
        </form>
        <div className="mt-4"><QuotaBadge quota={quota} /></div>
      </section>

      <section className="mt-12" aria-live="polite">
        {status === 'idle' && <HowItWorks/>}
        {status === 'loading' && (
          <>
            <div className="flex items-center justify-center gap-3 text-muted mb-10"><Spinner /> Fetching games from Chess.com…</div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => <GameCardSkeleton key={i} />)}
            </div>
          </>
        )}
        {status === 'error' && (
          <Card className="mx-auto max-w-lg text-center">
            <p role="alert" className="text-bad">{error.message}</p>
            <Button variant="outline" className="mt-4" onClick={() => search(searched)}>Try again</Button>
          </Card>
        )}
        {status === 'success' && games.length === 0 && (
          <Card className="mx-auto max-w-lg text-center">
            <h2 className="text-lg">No recent games for {searched}</h2>
            <p className="mt-1 text-sm text-muted">Check the spelling, or play a game on Chess.com first. Recent games show up here.</p>
          </Card>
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