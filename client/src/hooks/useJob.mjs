/*
useJob hook (frontend).
Tracks one analysis job and keeps it up to date until it's finished.
Starts with the response passed from the game card, if there is one. If that response
already has the finished analysis (a cache hit), it doesn't poll at all.
Otherwise it uses startPolling to check the job status: every second while the tab is visible,
and every 5 seconds when the tab is in the background, to save requests.
Returns the latest job and any error (e.g. job expired, or logged out).
Polling stops and any request still running is cancelled when the page unmounts or the id changes.
*/

import { useEffect, useRef, useState } from 'react';
import { getJob } from '../api/games';
import { startPolling } from '../api/poller';

export function useJob(id, initial = null) {
  const [job, setJob] = useState(initial);
  const [error, setError] = useState(null);
  const initialRef = useRef(initial);

  useEffect(() => {
    const first = initialRef.current;
    if (first?.status === 'done' && first.analysis) return;   // the POST already returned the finished analysis
    const ctrl = new AbortController();
    const stop = startPolling({
      fetchJob: () => getJob(id, ctrl.signal),
      onJob: setJob,
      onError: setError,
      intervalMs: () => (document.hidden ? 5000 : 1000),     // slow down in background tabs
    });
    return () => { stop(); ctrl.abort(); };
  }, [id]);

  return { job, error };
}