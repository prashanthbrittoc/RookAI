import { Card, Button, Input } from '../components/ui';

export default function Home() {
  return (
    <Card className="mx-auto max-w-lg">
      <h1 className="mb-1 text-xl font-semibold">Load a player</h1>
      <p className="mb-4 text-sm text-slate-400">Enter a Chess.com username to see recent games and get coaching on your mistakes.</p>
      <div className="flex items-end gap-2">
        <div className="flex-1"><Input id="username" label="Chess.com username" placeholder="e.g. hikaru" disabled /></div>
        <Button disabled>Load games</Button>
      </div>
      <p className="mt-3 text-xs text-slate-500">Wired up tomorrow.</p>
    </Card>
  );
}