/*
Quota badge (frontend).
Shows how many free analyses the user has left this week, e.g. "3 of 5 analyses left this week".
The badge is red when none are left, amber when only 1 is left, and neutral otherwise.
If any analyses are still queued or running, it adds "(N in progress)", because those
will use up slots once they finish.
When none are left, it shows the date the next free slot opens.
Shows nothing until the quota has loaded.
*/

import { Badge } from './ui';

export default function QuotaBadge({ quota }) {
  if (!quota) return null;
  const { remaining, limit, pending, resetsAt } = quota;
  const tone = remaining === 0 ? 'bad' : remaining <= 1 ? 'warn' : 'neutral';
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
      <Badge tone={tone}>{remaining} of {limit} analyses left this week</Badge>
      {pending > 0 && <span>({pending} in progress)</span>}
      {remaining === 0 && resetsAt && <span>Resets {new Date(resetsAt).toLocaleDateString()}</span>}
    </div>
  );
}