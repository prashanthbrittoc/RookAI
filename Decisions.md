# 10-11-2026: WASM vs native on Railway
- Measured 5 positions on Railway (single run each, host showed 48 CPUs):
  depth 12: native 299 ms, WASM 117 ms; depth 16: native 1310 ms, WASM 1457 ms.
- Speed was roughly equal; engines disagreed on best move in several positions
  (native is full-strength with the large network, WASM is the lite build).
- Decision: native, because speed is equal and evaluation quality is higher.
  Needs a Dockerfile (already working). Fallback: WASM.
- Gotchas: Dockerfile must be named exactly "Dockerfile" (Linux is case-sensitive);
  Root Directory must be set to /server/bench.

# 16-11-2026: v1 vs v2
 Mistakes are tagged by theme using verified facts (mate, capture, opening) and each theme has its own coaching hint, because one generic prompt gave generic tips.
- Level bands (beginner/improving/intermediate) change vocabulary and how much is explained.
- Guard: skip when played move equals the engine best move (depth noise).
- Prompt versioned (PROMPT_VERSION) so cached results from an old prompt can be told apart.
- Scorecard result: v1 27/29 clean -> v2 26/29 clean on 1 mistakes. Remaining failures: 2 .

# 21-11-2026: Resilience and cost control for LLM calls
- Used the SDK's built-in retries (maxRetries 3, 30 s timeout) instead of a custom backoff loop.
- Errors classified retryable vs not (429/5xx/network vs 401/400/bad output) so the Week 4 queue can decide.
- Max 5 explanations per game and concurrency 3
- Failures are per item: a game returns partial results plus a failures list.
- Game summary computed in code, not by the LLM: exact, free, instant.

## 2026-11-06: Caching analyses in MongoDB
- Key = hash of (moves, color, depth, level, model, prompt version, analysis version). Headers, clocks and usernames excluded, so identical games from different users share one result.
- Hash uses the move list, not the PGN text, so clock comments don't cause misses.
- Only complete results are cached; partial ones are returned but not stored.
- Cache failures never fail the request (cache is an optimization).
- Duplicate protection: in-flight map (one process) + unique index with duplicate-key handling (many processes).
- Measured: miss vs hit timings
- Known limit: changing PROMPT_VERSION or ANALYSIS_VERSION orphans old documents (no cleanup yet).

## Week 2 recap (Nov 2 - 8)
Shipped: Claude explanation pipeline (JSON output, themes, levels), invented-move check,
resilience (retries, error classes, concurrency), MongoDB cache with usage events and a report,
restructure into src/.

Numbers:
- Cost per explained game: $0.000322 (Haiku). Tokens per game: 1680 in / 308 out.
- Cache miss: 3.331 s, $0.0007401. Cache hit: 117.691 ms, $0.
- Scorecard: 27/29 explanations clean on 29 real mistakes.
- Tests: 72 passing. 

Known limitations: old cache entries are never cleaned up; the in-flight dedupe only works within one
process; theme tagging is a heuristic; explanations are only as good as the engine facts.

- Built a pipeline that detects blunders with Stockfish and generates plain-English coaching with the Claude API, validating output against engine-verified facts.
- Cut repeat-analysis cost to $0 with a MongoDB cache keyed on game, player, depth and prompt version; 
  cache hits return in 118 ms vs 3.3 s.
- Added retries, error classification and bounded concurrency;

## 2026-11-27: Chess.com service
- The server fetches PGNs itself; the client sends (username, gameId, archive), never raw PGN. Only real games get analyzed, and the browser can't send junk.
- archive month travels with the game ID so fetching one game costs one request, not a search.
- Usernames validated against a strict pattern before building URLs (no path injection).
- Typed errors with codes (USER_NOT_FOUND, RATE_LIMITED, TIMEOUT...) carry an HTTP status, so the API error handler stays trivial.
- Sequential month fetches, short TTL cache and a descriptive User-Agent, to be a polite API client.
- Variants and games without PGN are filtered out (we only analyze standard chess).

## 2026-11-28: Auth (signup/login)
- Single JWT in an httpOnly cookie, 7-day expiry, HS256 with the algorithm pinned on verify. No refresh rotation: it removes a lot of cross-site complexity and is enough for this app.
- Cookie flags depend on the environment: Lax in dev, SameSite=None + Secure in production, because Vercel and Railway are different sites.
- bcrypt cost 12; max password length 72 because bcrypt truncates beyond it.
- Same 401 for unknown email and wrong password, plus a dummy-hash comparison to keep timing similar.
- Known limit: signup reveals "email taken" (usability over enumeration resistance).
- app.mjs vs server.mjs split, so Supertest can mount the app without a port.
- One error shape everywhere: { error: { code, message, details? } }.

## 2026-11-29: Route protection, logout and CSRF defense
- requireAuth verifies the JWT signature only (stateless); /auth/me does the DB lookup, so a deleted account's token fails there.
- Logout clears the cookie (matching path and flags). It cannot revoke a copied token: accepted limitation of the single-JWT design.
- Origin check on POST/PUT/PATCH/DELETE: required because the production cookie is SameSite=None. Missing Origin is allowed (curl, tests, server-to-server); an empty allow-list blocks all browser POSTs (fail closed).
- Auth is covered by Supertest against an injected in-memory store: no database needed.

## 2026-11-30: CI and the games endpoint
- GitHub Actions runs the server tests on every push. Tests need no secrets because the engine, Claude client, database and Chess.com fetch are all injected fakes.
- GET /games/:username: requireAuth on the whole router, validated limit (max 30), username validated in the service. PGNs are stripped from the list; the server re-fetches a PGN by (id, archive) when analyzing.
- Route tests use the real Chess.com client with a fake fetch, so error mapping is tested end to end.
- Known gap: no per-user rate limit on this route yet (planned with the rate-limit work).

## 2026-12-10: Analyze endpoint
- Client sends (username, gameId, archive); the server fetches the PGN, takes the color from the player's side and derives the level from their rating. Clients cannot choose options that change cost or cache fragmentation.
- Analysis ID = cache key (stable, unguessable, shared across users; becomes the job ID in Week 4).
- Response omits cost, tokens and internal versions.
- A fresh Stockfish engine per analysis behind a concurrency limiter (max 2): Engine handles one query at a time, and unlimited parallel engines would exhaust CPU.
- Partial results (some explanations failed) are returned with partial:true and not cached.
- Known limit: the request is synchronous and takes s on a miss; Week 4 moves it to a background job.

## 2026-12-02: API hardening
- helmet for security headers; no-store on all API responses (personal data).
- CORS: exact-origin allow-list shared with the Origin check, credentials on, never a wildcard. CORS protects browser users only; requireAuth and the Origin check still guard the API itself.
- Rate limits: login (failed attempts only) and signup per IP; games and analyze per user (after requireAuth). Custom error code TOO_MANY_REQUESTS so it isn't confused with Chess.com's RATE_LIMITED.
- trust proxy configurable (TRUST_PROXY=1 behind Railway), else all users share one bucket.
- Counters are in-memory: fine for one instance; multi-instance needs a shared store (Redis).
- Validation audit: every route input is schema-checked; error responses return field paths and messages, never submitted values.

## 2026-12-03: Free-tier quota and cost protection
- Per-user limit on fresh, complete analyses in a rolling 7-day window; cache hits and failed runs are free for the user. Exact reset time is returned with the 429.
- Global daily ceiling on all fresh runs (kill switch against signup farming); returns 503.
- Order: cache lookup first, quota check only on a miss, before any paid work. Injected as a guard so the service stays testable.
- Cache lookup fails open (optimization); quota check fails closed (cost control).
- userId is stored on usage events but excluded from the cache key, so results are shared across users.
- Known limit: count-then-act race lets one user overshoot by 1-2 under simultaneous requests; mitigated by rate limits and the concurrency limiter.

## 2026-12-4 First deploy (Railway, native Stockfish)
- Docker image with apt-installed Stockfish (native, not WASM); ENGINE_CMD points at /usr/games/stockfish.
- Boot self-test runs a real evaluation, so a broken engine fails the deploy instead of the first user.
- Engine hardening: a dead or missing process rejects pending calls (EngineError -> 503 ENGINE_FAILED); previously it would hang the request, leak a concurrency slot, or crash the API. Per-analysis timeout kills a runaway engine.
- Graceful shutdown on SIGTERM (Railway redeploys).
- Production uses a separate database (rookai_prod), a separate JWT secret and a separate Anthropic key with its own spend limit.
- TRUST_PROXY=2 so rate limits key on the real client IP (verified from a second network).

## 2026-12-5: Async analysis with BullMQ
- POST /analyze answers from the cache instantly (200), joins a running job, or enqueues a new one (202). The request never waits on Stockfish or Claude.
- Job ID = cache key: BullMQ ignores a second add with the same ID, so duplicate requests (even from different users) share one job and one bill.
- A finished-but-uncached job (partial or failed) is removed before re-enqueueing; otherwise dedupe would point users at a result that doesn't exist.
- The quota check runs at enqueue time and counts queued jobs, because with a queue the usage event is only written on completion (otherwise a user could enqueue past their limit).
- Worker is embedded in the API behind RUN_WORKER; the same code runs as a separate service by flipping the flag. Worker concurrency (2) bounds parallel Stockfish processes.
- Worker deps carry no guard: quota is enforced once, where the user can be told immediately.

## 2026-12-07: Job status endpoint with progress
- GET /jobs/:id answers from the cache first (finished work), then from the job (work in flight): queued with position, running with progress, retrying, failed with a safe message. A result outlives its job (jobs expire after 10 minutes, the cache doesn't).
- Progress is a callback (worker -> service -> engine loop), kept out of the cache key. It is wrapped so a failing progress update can never fail an analysis.
- Partial results aren't cached, so the job's return value carries them for 10 minutes and the status endpoint serves them from there.
- Raw failure text is never returned: failedReason is only shown if it is our own {code, message} JSON, otherwise a generic message.
- Position in the queue is derived from job timestamps rather than list order, which doesn't depend on BullMQ's internal ordering.
- Polling is rate-limited per user (120/min) so a runaway client loop is bounded.

## 2026-12-08: Redis on Railway, retries and safe failures
- Redis runs as a Railway service reached over the private network. The connection uses family 0 so it works whether the internal hostname resolves over IPv4 or IPv6. The API's health check does not depend on Redis, so a Redis hiccup doesn't restart a healthy API.
- One retry with exponential backoff, only for transient causes (engine crash, Claude 429/5xx, network). Invalid input, timeouts and unknown errors fail at once via UnrecoverableError: a retry re-runs Stockfish and Claude, so retries must be rare.
- Users see only a fixed {code, message} table, stored as JSON in failedReason. Raw error text stays in server logs.
- Failures consume no quota (usage events are written only on success). Failed attempts' Claude spend isn't recorded; the provider spend limit is the backstop.
- The worker still runs inside the API (RUN_WORKER=true). Splitting it into its own service is a config change, not a code change.

## 2026-12-11: Client foundation
- Vite + React + Tailwind in client/ beside server/, plain JavaScript.
- The client always calls /api/...; in dev Vite proxies it to the server and strips the prefix. A Vercel rewrite can do the same in production, so the cookie is first-party (SameSite=Lax). VITE_API_BASE overrides this if I fall back to cross-site cookies. The cookie decision stays open until Dec 13.
- One fetch wrapper (credentials: 'include'), one ApiError (status, code, message, details) mirroring the server's error shape.
- Auth state lives in a context provider. The session is restored by GET /auth/me on load, because the token is an httpOnly cookie the JS can't read.
- Single-token auth means no silent refresh: a 401 from any non-auth call clears the user and sends them to login.
- Route guards: ProtectedRoute remembers the page you were headed to; GuestOnly keeps logged-in users off /login.

## 2026-12-12: Games list and the Analyze flow
- All server shapes go through one adapter (toGameVM) so UI components use stable field names and a server change touches one function.
- useGames cancels the previous request with an AbortController and ignores any aborted response, so a slow search for "A" can't overwrite a newer search for "B".
- The Analyze button isn't disabled when the quota hits zero: already-analyzed games are free and instant, so the server decides (200 cached, 429 for new work) and the card shows its message.
- Analyze navigates to /analysis/:id with the POST response in router state, so a cached result can render instantly while the page also asks GET /jobs/:id.
- Frontend tests (Vitest) cover the fetch wrapper's error mapping and the adapter; components stay thin.

## 2026-12-14: Complete Analysis Page 
- The analysis already carried every move (SAN plus eval per ply), so the viewer needed no server change. The adapter joins `mistakes` (positions, UCI moves, loss) with `items` (coaching text) by ply, and converts the engine's best move from UCI to SAN with chess.js against the stored position.

## 2026-12-15: Production setup behind Vercel
- The browser only talks to Vercel; a rewrite forwards /api/* to Railway. The cookie is first-party (SameSite=Lax), which also works in Safari, and there is no CORS to manage.
- Two proxies sit in front of Express, so TRUST_PROXY is set to the hop count I measured (a temporary route showing req.ip and X-Forwarded-For, plus a spoofed-header test). Per-IP limits now see the real visitor.
- Only the production address is in CLIENT_ORIGINS, so preview deployments are rejected by the origin check by design.
- Production limits are set from the Anthropic spend cap down: per-user weekly quota, a global daily ceiling, and a provider monthly limit.

## 2026-12-16: Polish
- The summary header is computed in the browser from data the analysis already returns (a pure function with tests), so no server change was needed.
- Average loss per move uses only the player's own moves.
- An error boundary replaces a blank screen with a message and a reload button.
- Loading uses skeleton cards (same shape as the final cards) and respects reduced-motion settings.
- Lighthouse run against the live site; scores recorded in the README.
- Improved Lighthouse scores to 100 accessibility / 100 best practices / 96+ performance on the main page (accessibility up from 95, SEO from 83 to 92) through a contrast, semantic-heading and metadata pass.

## 2026-12-17: README
- README leads with the live demo, a screenshot and real numbers, because that's what a reader sees in the first 90 seconds.
- Architecture is a Mermaid diagram in the README, so it renders on GitHub and stays editable.
- Env var table is generated from a grep of the code, not from memory.
- Known limitations are listed openly.

## 2026-12-18: Demo
- Used a README GIF and screenshots in place of a narrated video. They show up where people already look (the repo page), and they cost much less to produce and maintain.
- Recorded with a separate demo account, one fresh analysis for the progress flow, cached games for everything else.

## 2026-12-19: Moved API and Redis to Singapore
- Railway (API + Redis) was in US East, MongoDB Atlas in Mumbai: each of the ~6-8 sequential
  DB/Redis calls in POST /analyze crossed the ocean.
- Moved Railway services to Singapore (closest region to Mumbai and to Indian users).
- POST /analyze: 1.9 s → ~600 ms (median of 5, measured from the browser).

## 2026-12-19: Ship prep
- Verified a fresh clone against an empty database following only the README; fixed the gaps it found.
- Known gap: with Redis down, the API hangs instead of failing fast with a 503.

## 2026-12-20: Shipped v1.0.0
- Final checks on the live site from a private window and a phone; production guards verified (quota 5/week, global daily ceiling, spend cap, no debug routes).
- Known later items: token revocation, SSE instead of polling, splitting the worker into its own service.