/*
"How it works" section (frontend), shown on the home page.
Lists the three steps of using RookAI as numbered cards:
1. Load your games (enter your Chess.com username),
2. Pick a game (Stockfish finds where you lost ground),
3. Learn why (plain-English coaching for each mistake).
Uses an ordered list (<ol>) so screen readers announce it as numbered steps.
Cards stack on phones and sit in a row of three on wider screens.
The steps are kept in the STEPS array, so the wording is easy to change in one place.
*/

const STEPS = [
  { n: 1, title: 'Load your games', text: 'Enter your Chess.com username.' },
  { n: 2, title: 'Pick a game', text: 'Stockfish finds where you lost ground.' },
  { n: 3, title: 'Learn why', text: 'Plain-English coaching for each mistake.' },
];

export default function HowItWorks() {
  return (
    <ol className="mx-auto grid max-w-3xl gap-4 sm:grid-cols-3">
      {STEPS.map((s) => (
        <li key={s.n} className="rounded-2xl border border-line bg-surface p-5 text-left">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent">{s.n}</span>
          <h2 className="mt-3 text-lg">{s.title}</h2>
          <p className="mt-1 text-sm text-muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}