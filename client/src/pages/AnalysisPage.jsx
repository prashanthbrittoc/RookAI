/* eslint-disable react-hooks/preserve-manual-memoization */
/*
Analysis page (frontend, full version).
Opens at /analysis/:id and shows the right screen for the job's current state:
loading: a spinner until the first status arrives;
polling error (e.g. job expired, logged out): the error message;
failed: "We couldn't analyze this game" with the reason, plus a "Try again" button
if the original request details were passed in;
done: the game viewer with the mistakes and explanations, plus an amber notice
if some explanations couldn't be generated (partial result);
queued, running or retrying: the progress card (JobStatus).
"Try again" sends the same analyse request again and replaces the URL with the new job id.
The outer AnalysisPage uses the location key as a React key, so each retry
remounts the screen and starts polling fresh.
A "Back to games" link is shown on every screen except the loading spinner.
*/

import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { analyzeGame } from '../api/games';
import { toAnalysisVM } from '../api/analysis';
import { useJob } from '../hooks/useJob';
import { Button, Card, Spinner } from '../components/ui';
import JobStatus from '../components/JobStatus';
import GameViewer from '../components/GameViewer';
import { useDocumentTitle } from '../hooks/useDocumentTitle.mjs';

// A retry navigates again with a new location.key, which remounts the screen and restarts polling
export default function AnalysisPage() {
  const location = useLocation();
  return <AnalysisScreen key={location.key} />;
}

function AnalysisScreen() {
  const { id } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { job, error } = useJob(id, state?.initial);
  const vm = useMemo(() => (job?.analysis ? toAnalysisVM(job.analysis) : null), [job?.analysis]);   
  const request = state?.request;
  const [busy, setBusy] = useState(false);
  const [retryError, setRetryError] = useState(null);
  useDocumentTitle('Analysis')


  async function retry() {
    setBusy(true); setRetryError(null);
    try {
      const out = await analyzeGame(request);
      navigate(`/analysis/${out.id}`, { replace: true, state: { initial: out, request } });
    } catch (e) { setRetryError(e); setBusy(false); }
  }

  const back = <Link to="/" className="text-sm text-accent hover:underline">← Back to games</Link>;

  if (error) {
    return <div>{back}<Card className="mx-auto mt-6 max-w-lg text-center"><p role="alert" className="text-bad">{error.message}</p></Card></div>;
  }
  if (!job) return <div className="flex justify-center py-20"><Spinner /></div>;

  if (job.status === 'failed') {
    return (
      <div>{back}
        <Card className="mx-auto mt-6 max-w-lg text-center">
          <h2 className="mb-2 text-xl">We couldn't analyze this game</h2>
          <p role="alert" className="text-bad">{job.failure?.message}</p>
          {retryError && <p role="alert" className="mt-2 text-sm text-bad">{retryError.message}</p>}
          {request && <Button className="mt-4" onClick={retry} disabled={busy}>{busy ? 'Starting…' : 'Try again'}</Button>}
        </Card>
      </div>
    );
  }

  if (job.status === 'done' && job.analysis) {
    return (
      <div>{back}
        {job.partial && <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Some explanations couldn't be generated for this game. The rest are shown below.</p>}
        <div className="mt-4"><GameViewer vm={vm} /></div>
      </div>
    );
  }

  return <div>{back}<div className="mt-6"><JobStatus job={job} /></div></div>;
}