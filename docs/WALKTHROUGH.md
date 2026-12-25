# System Walkthrough — Krikbuzz Live

This walkthrough explains how **Krikbuzz Live** works end-to-end across all subsystems.

---

## 1. Overall Architecture

```mermaid
flowchart LR
    Client["React 18 + Vite + Tailwind (HTTPS / WSS)"]
    API["Express REST API (Node.js ESM)"]
    WS["Native ws Server (/ws)"]
    Sim["Demo Ball Simulator (Singleton)"]
    AI["Gemini AI + Guardrails"]
    DB["PostgreSQL (Prisma ORM)"]

    Client -->|REST + Bearer JWT| API
    Client <-->|Live Ball, Chat & Commentary| WS
    Sim -->|recordNextBall tx| DB
    API -->|Prisma Queries & Tx| DB
    WS -->|Missed-Ball Replay| DB
    Sim -->|Post-Commit| WS
    API -->|Async Commentary / Ask / Moderation| AI
    AI -->|Trusted Stats| DB
```

- **Frontend (`frontend/`)**: Single-page React application (`react-router-dom`) connecting to REST (`VITE_API_URL`) and WebSocket (`VITE_WS_URL`). Never holds backend secrets.
- **Backend (`backend/`)**: Single HTTP server (`http.createServer(app)`) hosting both Express REST routes and the native `ws` WebSocket server on `/ws`.
- **Database**: PostgreSQL (`krikbuzz`) accessed exclusively through Prisma ORM (`backend/prisma/schema.prisma`).

---

## 2. Authentication and Roles

- **Password Security**: `backend/src/services/auth.service.js` hashes passwords with `bcryptjs` (12 salt rounds) and normalizes emails (`trim().toLowerCase()`). Login runs a dummy `bcrypt.compare()` on unknown emails and returns a generic `401 Invalid email or password` to prevent user enumeration.
- **JWT & RBAC**: Tokens are signed with `HS256` (`sub: user.id`, `role: user.role`, `exp: JWT_EXPIRES_IN`).
- **Role Enforcement**: `POST /api/auth/signup` always forces `role: 'fan'` and ignores client-supplied role fields. Admin accounts are provisioned strictly via `backend/prisma/seed.js` using environment variables (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Protected routes use `authenticate()` (`401`) and `requireRole('admin')` (`403`).

---

## 3. Ball Simulation and Persistence

- **Pure Scoring Engine (`backend/src/services/scoringEngine.js`)**: Computes legal vs. illegal deliveries (`wide` and `no_ball` do not advance `legalBalls`; `bye` and `leg_bye` do), `"X.Y"` overs notation, run rate, extras, fours, sixes, and wickets.
- **Transactional Persistence (`backend/src/services/match.service.js`)**: `recordNextBall()` runs inside `prisma.$transaction(...)` with a PostgreSQL row-level lock (`SELECT id FROM matches WHERE id = ... FOR UPDATE`) and `@@unique([matchId, sequenceNumber])` on `Ball`.
- **Endless Demo Simulator (`backend/src/simulator/demoSimulator.js`)**: Controlled by `RUN_SIMULATOR=true` and `SIMULATOR_INTERVAL_MS=3000`. Runs as a process singleton with an `isTickRunning` guard. When `demo` completes Innings 2, it increments `Match.cycle`, updates `Match.currentCycleStartSeq`, and resets innings scores while keeping `Ball.sequenceNumber` monotonically increasing forever.

---

## 4. WebSocket Fan-Out

- `backend/src/websocket/matchSocket.js` attaches `WebSocketServer` in `noServer` mode to `http.Server` at `/ws?matchId=<id>&since=<seq>`.
- On upgrade, it validates Origin (`FRONTEND_URL`), `WS_MAX_CONNECTIONS`, `matchId` (DB existence), `since` (non-negative integer), and JWT (`401` on invalid/expired).
- After `recordNextBall()` commits to PostgreSQL, `onBallCommitted()` synchronously serializes `{ type: "ball", seq, ...ballData, scoreboard, match }` once and sends it to all live subscribers in that match's room.
- Heartbeat `ping`/`pong` (`WS_HEARTBEAT_INTERVAL_MS=30000`) terminates stale sockets and cleans up room memory.

---

## 5. Reconnection and Replay

To eliminate race conditions between historical database replay and newly arriving live balls, `matchSocket.js` uses a **subscribe-first, buffer-live, replay-history, drain-buffer** sequence:

1. **Subscribe First**: Add the client to the match room immediately with `mode: 'replaying'` and `lastSentSeq = sinceSeq`.
2. **Buffer Live Events**: Any live ball broadcast while the DB query is running is pushed into `client.buffer`.
3. **Replay History**: Query PostgreSQL for `Ball` rows where `sequenceNumber > sinceSeq` in ascending order and send them (`updating lastSentSeq`).
4. **Drain Buffer Atomically**: Sort `client.buffer` by `seq`, send only events where `seq > client.lastSentSeq`, clear the buffer, and switch `mode = 'live'`.

On the frontend, `useMatchSocket` (`frontend/src/hooks/useMatchSocket.js`) tracks `lastSeqRef` and reconnects automatically with exponential backoff using `since=${lastSeqRef.current}`.

---

## 6. Prediction Scoring

- **Submission (`POST /api/matches/:id/predictions`)**: Acquires `FOR UPDATE` on `matches`, verifies the over has not started (`legalBalls <= over * 6` and no `Ball` exists for that `(cycle, innings, over)`), and enforces `@@unique([userId, matchId, cycle, inningsNumber, overNumber, predictionType])`.
- **Locking & Settlement**: Inside `recordNextBall()`'s transaction, `lockAndScoreOverPredictions()` locks pending predictions on the first delivery of an over and settles them when `(legal && newLegalBalls % 6 === 0) || inningsEnded`.
- **Buckets & Points**: `0-5`, `6-10`, `11+`. Exact match = `10` pts, adjacent bucket = `3` pts, non-adjacent = `0` pts. Settlement uses `where: { id, status: 'pending' }` so no prediction can ever be scored twice.

---

## 7. AI Grounding and Moderation

- **Async Ball Commentary (`backend/src/services/ai.service.js`)**: Runs via `void handleBallCommentary(ball)` *after* `broadcastBall()` so live scoring is never delayed. Sends only single-ball fields to Gemini (`3000ms` timeout, deterministic fallback), updates `Ball.commentary`, and emits `{ type: "commentary", ... }`.
- **Ask the Match (`POST /api/matches/:id/ask`)**: Computes authoritative stats in PostgreSQL (`computeMatchFacts()`), blocks prompt-injection patterns, refuses unstored player-level stats (e.g., *"Who is the top scorer?"*), and passes only structured `MATCH_FACTS` + delimited user input to Gemini.
- **Chat Moderation (`backend/src/services/moderation.service.js`)**: Runs after the atomic `5 messages / 10s` per-user rate limiter. Combines fast local rules (`runLocalModeration`) with Gemini classification (`3000ms` timeout, safe fallback), rejecting abusive messages with HTTP `422`.

---

## 8. Scaling Limitations

- **Single-Instance State**: The `demoSimulator` singleton, WebSocket room `Map`, and `createUserChatRateLimiter` `Map` live in-memory per Node.js process.
- **Multi-Instance Path**: To scale horizontally across multiple backend containers, set `RUN_SIMULATOR=true` on **one** designated instance (`false` on others), introduce Redis Pub/Sub for cross-instance WebSocket broadcasting, and back the chat/auth rate limiters with Redis.
