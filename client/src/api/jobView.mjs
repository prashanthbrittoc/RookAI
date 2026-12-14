/*
Job progress text (frontend).
describeJob turns a job's status into a friendly label and a progress-bar percentage:
queued: "Waiting in line: N ahead of you" or "Next in line…" (5%);
running, engine stage: "Analyzing position X of Y", filling the bar from 10% to 80%;
running, explaining stage: "Writing your coaching notes…" (90%);
running with no progress yet: "Starting the engine…" (8%);
retrying: "Hit a snag, retrying (attempt X of Y)…" (8%);
anything else: "Working…" (5%).
Most of the bar is given to the engine stage because that's where most of the waiting happens.
*/

export function describeJob(job) {
  const p = job.progress;
  switch (job.status) {
    case 'queued':
      return { label: job.position > 1 ? `Waiting in line: ${job.position - 1} ahead of you` : 'Next in line…', pct: 5 };
    case 'running':
      if (p?.stage === 'engine' && p.total > 0) return { label: `Analyzing position ${p.done} of ${p.total}`, pct: 10 + (p.done / p.total) * 70 };
      if (p?.stage === 'explaining') return { label: 'Writing your coaching notes…', pct: 90 };
      return { label: 'Starting the engine…', pct: 8 };
    case 'retrying':
      return { label: `Hit a snag, retrying (attempt ${job.attempt} of ${job.maxAttempts})…`, pct: 8 };
    default:
      return { label: 'Working…', pct: 5 };
  }
}