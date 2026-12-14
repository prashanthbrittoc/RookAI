/*
Job status card (frontend).
Shown on the analysis page while the analysis is still queued, running or retrying.
Uses describeJob to get a friendly label and percentage, then shows a progress bar
with that label underneath (e.g. "Analyzing position 12 of 80").
Tells the user they can leave the page, because the analysis keeps running on the server.
aria-live lets screen readers announce the label when it changes.
*/

import { describeJob } from '../api/jobView';
import { Card, ProgressBar } from './ui';

export default function JobStatus({ job }) {
  const { label, pct } = describeJob(job);
  return (
    <Card className="mx-auto max-w-lg text-center">
      <h2 className="mb-4 text-xl">Analyzing your game</h2>
      <ProgressBar value={pct} label={label} />
      <p className="mt-3 text-sm text-muted" aria-live="polite">{label}</p>
      <p className="mt-6 text-xs text-muted">You can leave this page: the analysis keeps running and will be saved.</p>
    </Card>
  );
}