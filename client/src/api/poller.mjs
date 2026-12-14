/*
Job polling helper (frontend).
startPolling keeps asking the server for a job's status until the job is finished.
After each successful check it passes the job to onJob. It stops once the status is
"done" or "failed", otherwise it checks again after intervalMs (1 second by default;
it's a function, so the delay can change, e.g. slower while queued).
If a check fails, it backs off: waits 2s, 4s, 8s, then up to 10s, and goes back to normal
speed after the next success.
It gives up and calls onError straight away on a 404 (job expired) or 401 (logged out),
since those won't fix themselves, or after 5 failures in a row (e.g. the network is down).
Returns a stop function. Calling it (e.g. when the page unmounts) cancels the next check
and ignores any answer still on its way.
*/

export const TERMINAL = new Set(['done', 'failed']);

export function startPolling({ fetchJob, onJob, onError, intervalMs = () => 1000, maxFailures = 5 }) {
  let stopped = false;
  let timer = null;
  let failures = 0;

  async function tick() {
    try {
      const job = await fetchJob();
      if (stopped) return;
      failures = 0;
      onJob(job);
      if (TERMINAL.has(job.status)) return;
    } catch (e) {
      if (stopped || e.name === 'AbortError') return;
      failures += 1;
      // 404 (expired) and 401 (logged out) can't fix themselves; network blips can
      if (e.status === 404 || e.status === 401 || failures >= maxFailures) { onError(e); return; }
    }
    timer = setTimeout(tick, failures ? Math.min(1000 * 2 ** failures, 10_000) : intervalMs());
  }

  tick();
  return () => { stopped = true; clearTimeout(timer); };
}