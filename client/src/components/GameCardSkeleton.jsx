/*
Game card loading placeholder (frontend).
Shown in the results grid while games are loading from Chess.com, in place of real game cards.
Grey bars roughly match a real card's layout (title, details line, Analyze button),
so the page doesn't jump when the real cards appear.
The bars pulse only if the user hasn't turned on "reduce motion" in their system settings.
aria-hidden hides it from screen readers, because it has no real content.
*/

import { Card } from './ui';

export default function GameCardSkeleton() {
  return (
    <Card className="space-y-3 p-5 motion-safe:animate-pulse" aria-hidden="true">
      <div className="h-5 w-2/3 rounded bg-line" />
      <div className="h-4 w-1/2 rounded bg-line" />
      <div className="h-10 w-24 rounded-full bg-line" />
    </Card>
  );
}