/*
Analysis page (frontend, early placeholder version).
Opens at /analysis/:id. It first shows the response passed from the game card
(if the user came from there), then fetches the latest status of that analysis job from the server.
For now it just prints the raw JSON so you can see what the server returns.
Shows the error message if the request fails. The request is cancelled if the user leaves the page.
*/

import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getJob } from '../api/games';

export default function AnalysisPage() {
  const { id } = useParams();
  const location = useLocation();
  const [data, setData] = useState(location.state?.initial ?? null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const c = new AbortController();
    getJob(id, c.signal).then(setData).catch((e) => { if (e.name !== 'AbortError') setError(e); });
    return () => c.abort();
  }, [id]);

  return (
    <div>
      <Link to="/" className="text-sm text-accent hover:underline">← Back to games</Link>
      <h1 className="mt-4 text-2xl">Analysis</h1>
      {error ? (
        <p role="alert" className="mt-4 text-bad">{error.message}</p>
      ) : (
        <pre className="mt-4 max-h-[60vh] overflow-auto rounded-xl border border-line bg-surface p-4 text-xs">{JSON.stringify(data, null, 2)}</pre>
      )}
    </div>
  );
}