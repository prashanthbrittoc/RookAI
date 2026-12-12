/*
useGames hook (frontend).
Manages searching for a Chess.com user's games: status (idle, loading, success or error),
the list of games, and any error.
search(username) fetches that user's games. Starting a new search cancels the previous one,
so if the user types a second name quickly, an older, slower response can never
overwrite the newer results.
Cancelled requests are ignored instead of shown as errors.
Any request still running is cancelled when the component unmounts.
*/

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchGames } from '../api/games';

export function useGames() {
  const [state, setState] = useState({ status: 'idle', games: [], error: null });
  const ctrl = useRef(null);

  const search = useCallback(async (username) => {
    ctrl.current?.abort();                         // cancel the previous request
    const c = new AbortController();
    ctrl.current = c;
    setState({ status: 'loading', games: [], error: null });
    try {
      const games = await fetchGames(username, c.signal);
      if (!c.signal.aborted) setState({ status: 'success', games, error: null });
    } catch (error) {
      if (error.name !== 'AbortError' && !c.signal.aborted) setState({ status: 'error', games: [], error });
    }
  }, []);

  useEffect(() => () => ctrl.current?.abort(), []);   // cancel on unmount
  return { ...state, search };
}