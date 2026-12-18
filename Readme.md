# ♜ RookAI

Chess coaching from your own games. Enter a Chess.com username, pick a game, and RookAI
finds where you lost ground with Stockfish, then explains each mistake in plain English.

**Live demo:** https://rookai-three.vercel.app  ·  [![CI](https://github.com/prashanthbrittoc/RookAI/actions/workflows/ci.yml/badge.svg)](https://github.com/prashanthbrittoc/RookAI/actions)

![Demo](Docs/demo.gif)

![RookAI analysis screen](Docs/gameAnalysis.png)

## Screens
| Games | Analysis in progress | Mobile |
|---|---|---|
| <img src="Docs/games.png" width="280"> | <img src="Docs/gameProgress.png" width="280"> | <img src="Docs/gameAnalysisMobile.png" width="140"> |

## What it does
- Pulls your recent games from the public Chess.com API
- Runs Stockfish on every move and classifies inaccuracies, mistakes and blunders by centipawn loss
- Picks the biggest mistakes and has Claude explain each one: what happened, why it was bad, and what to try next time
- Replays the game on a board with a summary of blunders, mistakes and your biggest swing
- Caches finished analyses, so re-opening a game is instant and free

**By the numbers:** 195 server tests, 29 client tests · typical analysis takes ~4200 ms · Lighthouse 97/100/100/92.

## Try it
Sign up (email and password, no verification) and analyze a game. The free tier allows 5 new analyses per week;
re-opening an analyzed game doesn't count.

```mermaid
flowchart LR
  B[Browser] -->|"static files"| V["Vercel<br/>React SPA"]
  B -->|"/api/* (rewritten, same origin)"| R
  subgraph R["Railway: one Node container"]
    API["Express API<br/>auth, quota, rate limits"]
    W["BullMQ worker<br/>concurrency 2"]
    SF["Stockfish<br/>child process"]
    API -->|enqueue| Q[("Redis<br/>job queue")]
    Q --> W
    W --> SF
  end
  API --> M[("MongoDB<br/>users, analysis cache, usage")]
  W --> M
  API -->|games| C["Chess.com API"]
  W -->|explanations| L["Claude API"]
```

## Design decisions

**Analysis runs as a background job.** Analyzing one game takes tens of seconds: Stockfish looks at
every move, then Claude writes the explanations. That's too long to keep an HTTP request open, so
`POST /analyze` just queues a job (BullMQ on Redis) and returns 202 with a job id. The client then polls
`GET /jobs/:id` to see whether it's queued, running, retrying, failed or done, with progress while it
runs. I made the job id the same as the cache key, so if two people ask for the same game at the same
time, only one job runs. Polling is less elegant than websockets, but it's much simpler to run, and at
this scale it works fine.

**The cache key is built from the inputs.** Each result is stored under a sha256 hash of everything that
affects it: the moves, the player's color, engine depth, level, model, prompt version and analysis
version. If I change the prompt or bump the depth, the key changes and old results simply stop matching,
so I never have to clear the cache by hand. Only finished analyses get cached. If reading the cache
fails, the server just does the analysis again, since the cache is only there to save time and money.

**The quota fails closed.** Every Claude call costs real money, so I was more careful here than anywhere
else. The weekly limit per user counts jobs that are still queued, which stops someone from queuing 50
games at once. There's also a global daily cap on total analyses. If the quota check itself errors, the
request is refused. I'd rather turn away a user for a minute than wake up to a surprise API bill. Jobs
that fail don't count against your quota.

**Errors are sorted, and users never see raw ones.** A temporary problem, like a network blip, gets one
retry with backoff. A permanent problem stops the job straight away. Either way, the user gets a message
from a fixed list of error codes, not a stack trace.

**Login uses one httpOnly cookie.** After login the server sets a JWT (HS256, valid for 7 days) in an
httpOnly cookie, so JavaScript on the page can't read it. Passwords are hashed with bcrypt (cost 12), and
a wrong email and a wrong password both get the same 401, so nobody can use the login form to check
which emails have accounts. The downside is that I can't revoke a token before it expires, and there's
no refresh flow. For a project this size I accepted that. If I needed revocation, I'd add a token version
on the user or a sessions table.

**The API sits behind the same domain as the app.** The browser only ever talks to the Vercel domain, and
Vercel forwards `/api/*` to the server on Railway. Because of that, the cookie counts as first-party, so
Safari and Firefox don't block it, and I mostly avoid CORS. The server only accepts the production
origin, and it also checks the `Origin` header on every POST, PUT, PATCH and DELETE request.

**Server dependencies are passed in.** The engine, the Claude client, the database and the queue are all
handed to the code that uses them instead of being imported directly. That let me test the whole
pipeline with fake versions: the tests never hit the network or a real database and never spend API
credits, so CI is fast and free.

**The client has one adapter layer.** Only `toGameVM` and `toAnalysisVM` know what the server's responses
look like. They turn them into simple view models, and the rest of the UI only uses those. When the API
changes, I fix one file.

## Tech stack
React 19 · Vite · Tailwind v4 · react-router · react-chessboard · chess.js · Vitest  
Node 24 · Express · Zod · MongoDB (Mongoose) · Redis + BullMQ · Stockfish (UCI) · Anthropic Claude API · Jest  
Vercel (client) · Railway (API, worker, Stockfish) · GitHub Actions CI

## Run it locally
Prerequisites: Node 24, MongoDB, Redis, Stockfish on your PATH, an Anthropic API key.

```bash
git clone https://github.com/YOU/RookAI.git && cd RookAI
cd server && cp .env.example .env     # fill in the values below
npm install && npm run dev            # API on :3000
# in a second terminal
cd client && npm install && npm run dev   # app on :5173, /api is proxied to :3000
```

## Environment variables

### Server (`server/.env`)
| Variable | Required | Default | Purpose |
|---|---|---|---|
| **Core** | | | |
| `MONGODB_URI` | yes | | MongoDB connection string |
| `REDIS_URL` | yes | | Redis for the job queue |
| `ANTHROPIC_API_KEY` | yes | | Claude API key (read directly by the Anthropic SDK) |
| `JWT_SECRET` | yes | | Signs session tokens; use a long random string |
| `CLIENT_ORIGINS` | yes | | Comma-separated list of allowed origins |
| `PORT` | no | 3000 | Port the API listens on |
| `NODE_ENV` | no | | `production` in deployment |
| **Analysis** | | | |
| `CLAUDE_MODEL` | no | 'claude-haiku-5-5' | Claude model used for explanations |
| **Limits** | | | |
| `FREE_WEEKLY_LIMIT` | no | 5 | New analyses per user per rolling 7 days |
| `GLOBAL_DAILY_LIMIT` | no | 100 | Total new analyses per day, across all users |
| `BCRYPT_COST` | no | 12 | bcrypt work factor for password hashing |
| **Deployment** | | | |
| `TRUST_PROXY` | no | 2 | Number of proxy hops (2 on Vercel + Railway) |
| `COOKIE_SAMESITE` | no |   | `lax` in production |

### Client (`client/.env`)
| Variable | Required | Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE` | no |   | Base URL for API calls |

## Tests
```bash
cd server && npm test     # X tests, no network or database needed
cd client && npm test     # Y tests
```
CI runs both on every push.

## Known limitations
- Tokens can't be revoked before they expire, and there's no refresh flow
- Stockfish and the worker share one container with the API; at higher load I'd split the worker into its own service
- Polling instead of server-sent events or websockets
- Explanations come from an LLM and can be imperfect; the server rejects replies that cite moves that don't exist
- Only Chess.com is supported