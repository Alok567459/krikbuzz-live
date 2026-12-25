# Krikbuzz Live — Security Architecture & Policy

This document defines the mandatory security controls for **Krikbuzz Live** and is updated at the end of every development phase.

---

## 1. Security Architecture

Krikbuzz Live follows a defense-in-depth architecture separating the public React client, the authenticated API & WebSocket server, the PostgreSQL database (via Prisma), and external AI providers (Gemini):

```text
[React Client (HTTPS / WSS)]
        │
        ▼  (CORS + Helmet + Rate Limits + Request Size Limits)
[Backend API & WebSocket Server]
   ├── Env Validator (fail-fast startup)
   ├── Auth Middleware (JWT verify + DB/role check)
   ├── Input Validation & Sanitization
   ├── Prisma ORM (parameterized queries + transactions)
   └── AI Service (server-side only, timeout-guarded, prompt-hardened)
        │
        ▼  (Restricted credentials, SSL in prod)
[PostgreSQL Database]
```

Key principles:
- **Zero trust on client input**: User IDs, roles, match IDs, and scoring payloads are always validated server-side.
- **No secret leakage**: Backend secrets never cross into `frontend/` or API responses.
- **Fail-safe defaults**: Missing configuration halts startup; AI failures never block live scoring.

---

## 2. Authentication and Authorization Flow

- **Password Hashing**: Passwords are hashed using `bcrypt` with an appropriate cost factor. Plaintext passwords are never stored or logged.
- **JWT Handling**:
  - Signed with a strong `JWT_SECRET` (validated at startup).
  - Signatures and `exp` claims are strictly verified on every protected request.
  - User identity (`userId`, `role`) is derived exclusively from the verified JWT payload—never from request body, query params, or headers supplied by the frontend.
- **Middleware & RBAC**:
  - Authentication middleware attaches verified user context to `req.user` and returns `401 Unauthorized` on missing/invalid tokens.
  - Server-side role-based authorization middleware enforces role requirements (e.g., `ADMIN`, `SCORER`, `USER`) and returns `403 Forbidden` for insufficient privileges.
  - Admin and scoring endpoints are strictly protected.
- **Response Hygiene**: Password hashes and sensitive internal fields are explicitly excluded from all Prisma selects and API responses.

---

## 3. Environment Variable Management

- **Separation of Secrets**:
  - Local secrets reside in `.env` files, which are excluded from Git via `.gitignore`.
  - `.env.example` templates exist in `backend/` and `frontend/` with safe placeholder values only.
  - Separate configurations are maintained for `development` and `production`.
- **Frontend Isolation**: Only non-sensitive `VITE_*` public endpoints (`VITE_API_URL`, `VITE_WS_URL`) are exposed to React.
- **Startup Validation**:
  - The backend validates all required environment variables (`NODE_ENV`, `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_SECRET`, and conditional keys like `GEMINI_API_KEY`) on boot.
  - If any required variable is missing or malformed, the server logs a clear configuration error (without printing secret values) and exits immediately.

---

## 4. API Security Measures

- **Input Validation & Sanitization**: All request bodies, params, and query strings are validated against strict schemas before reaching business logic.
- **Mass Assignment Prevention**: Only explicitly allowlisted fields are passed to Prisma `create`/`update` calls.
- **HTTP & Error Hygiene**:
  - Appropriate status codes (`400`, `401`, `403`, `404`, `409`, `429`, `500`) are returned consistently.
  - Internal stack traces and database error details are suppressed in `production`.
- **Transport & Perimeter Controls**:
  - `CORS` configured with explicit `CLIENT_URL` origins.
  - `Helmet` security headers enabled.
  - Request body size limits enforced.
  - Rate limiting applied globally and tightened on auth, chat, and AI endpoints.
- **Idempotency & Concurrency**: Duplicate requests (e.g., duplicate scoring balls or duplicate predictions) are prevented using database unique constraints and Prisma transactions.

---

## 5. WebSocket Security

- **Handshake & Origin Verification**:
  - Connection parameters and `Origin` header are validated against `CLIENT_URL`.
  - Match IDs are validated before subscribing clients to match rooms.
  - Authenticated connections verify JWTs during handshake; unauthenticated clients cannot access protected events.
- **Message & Resource Limits**:
  - Incoming WebSocket payloads are schema-validated and bounded by maximum message size.
  - Per-IP/user connection limits and message rate limits are enforced.
- **Lifecycle & Privacy**:
  - Heartbeat (`ping`/`pong`) detects stale connections and cleans up disconnected clients.
  - Private user data (emails, tokens, internal IDs where unnecessary) is never broadcast.
- **Contract Preservation**: All security controls preserve the required live ball message contract.

---

## 6. Database Protection

- **Credentials & Access**:
  - Database connections use `DATABASE_URL` from environment variables; production uses a restricted, least-privilege database user.
  - The frontend has zero direct database access.
- **Schema Integrity**:
  - Foreign keys, `NOT NULL` constraints, and unique indexes enforce referential integrity and prevent duplicate predictions or duplicate ball scoring.
- **Transactions**: Critical multi-step operations (scoring updates, prediction settlement) execute inside atomic Prisma transactions (`$transaction`).
- **Logging Hygiene**: Passwords, JWTs, API keys, and full connection strings are never written to logs.

---

## 7. AI Security and Prompt Injection Protection

- **Key Isolation**: `GEMINI_API_KEY` is used exclusively on the backend and never sent to the client.
- **Rate Limiting & Moderation**: Server-side rate limits and content moderation are applied to user chat/prompts before storage, broadcast, or AI submission.
- **Prompt Injection Defense**:
  - User input is delimited and treated as untrusted data, separated from system instructions.
  - LLM output is treated as untrusted text—never executed as SQL, shell commands, or arbitrary code.
- **Trusted Grounding**: Match statistics fed to the AI are fetched directly from trusted Prisma database queries.
- **Resilience**: Strict timeouts and error boundaries wrap all AI calls so provider failures or latency never delay or disrupt live scoring.

---

## 8. Production Deployment Security

- **Transport**: Enforce `HTTPS` for all REST traffic and `WSS` for all WebSocket connections.
- **Headers & Cookies**: Enable `Helmet` security headers; if cookies are introduced, set `HttpOnly`, `Secure`, and `SameSite` attributes.
- **CORS & Secrets**: Restrict CORS to the production `CLIENT_URL` and use production-only secrets rotated independently from development.
- **Least Privilege**: Verify hosting, network firewall, and database user permissions; ensure admin endpoints are never exposed to unauthenticated or non-admin users.

---

## 9. Known Security Limitations

- *Phase 1 (Foundation)*: Application code, runtime environment validator, authentication middleware, database schema, and API/WebSocket servers are not yet implemented. These controls will be verified as each subsequent phase is built.

---

## 10. Phase Audit Log

### Phase 9 — Final Security Audit & Performance Validation
- **Scope**: Full-stack API, WebSocket, database, AI, frontend bundle, and dependency audit.
- **Checks Performed**:
  - Verified `frontend/src` and `frontend/dist` contain zero backend secrets.
  - Verified CORS `403`, JSON `100kb` limit (`413`), SQLi parameterization, and production stack trace suppression (`phase9Audit.test.js`).
  - Ran `npm audit --omit=dev`: Frontend `0` vulnerabilities; Backend `5` high advisories in `zod <4.6.6` (breaking major upgrade) and `prisma` CLI `@prisma/config` transitive deps (`deepmerge-ts`, `effect`), mitigated at runtime by body/payload/schema bounds.
- **Runtime / Automated Tests**: `cd backend && npm test` (**47/47 passed**); `cd frontend && npm run build` passed.

### Phase 8 / Phase 7 — AI Commentary, Ask the Match & AI Guardrails
- **Scope**: `ai.service.js`, `ai.validator.js`, `ai.controller.js`, `match.routes.js` (`POST /api/matches/:id/ask`), `server.js`, `AskMatchPanel.jsx`.
- **Checks Performed**:
  - Verified `GEMINI_API_KEY` stays strictly server-side and is never returned or logged.
  - Verified `askMatchQuestion()` blocks prompt-injection patterns (`ignore previous instructions`, SQL keywords, env/secret probing), wraps user input in `USER_QUESTION_START`/`USER_QUESTION_END` delimiters, and refuses unstored player-level questions.
  - Verified all match stats are computed in backend PostgreSQL queries (`computeMatchFacts`), never by the LLM.
  - Verified async ball commentary never blocks live scoring or WebSocket `{ type: "ball", ... }` delivery, and fails safely on AI provider errors/timeouts.
- **Vulnerabilities Found**: None in Phase 7 scope.
- **Runtime / Automated Tests**: `cd backend && npm test` — **41/41 passed** (`tests/ai.test.js` 4/4); `cd frontend && npm run build` passed.

### Phase 6 — Real-Time Fan Chat & AI Moderation
- **Scope**: `moderation.service.js`, `chat.service.js`, `chat.validator.js`, `rateLimit.js` (`createUserChatRateLimiter`), `matchSocket.js` (`broadcastChat`), `ChatPanel.jsx`.
- **Checks Performed**:
  - Verified `POST /api/matches/:id/chat` requires `authenticate()`, validates `text` (`1–500` chars) before rate-limiting/AI calls, and enforces `5` messages / `10s` per user atomically.
  - Verified `moderateChatMessage()` isolates `GEMINI_API_KEY` on the server, wraps untrusted user text in delimiters, enforces a `3000ms` timeout, and fails safely when Gemini is unavailable.
  - Verified abusive messages return HTTP `422` and are never persisted or broadcast.
  - Verified `formatChatEvent()` never exposes `email` or `passwordHash`.
- **Vulnerabilities Found**: None in Phase 6 scope.
- **Runtime / Automated Tests**: `cd backend && npm test` — **37/37 passed** (`tests/chat.test.js` 4/4); `cd frontend && npm run build` passed.

### Phase 5 — Match Predictions & Leaderboard
- **Scope**: `prediction.service.js`, `prediction.validator.js`, `prediction.controller.js`, `match.routes.js`, `frontend/src/components/predictions/*`, `AuthBar.jsx`.
- **Checks Performed**:
  - Verified `POST /api/matches/:id/predictions` requires `authenticate()` and derives `userId` strictly from `req.user.id` (never client body) and `createdAt` from DB server timestamp.
  - Verified `submitPrediction()` acquires `SELECT ... FOR UPDATE` on `matches` and checks both `legalBalls` and existing `Ball` rows (including wides/no-balls) before creating the prediction.
  - Verified `lockAndScoreOverPredictions()` guards updates with `where: { id, status: 'pending' }` so no prediction can be scored twice.
  - Verified `GET /api/matches/:id/leaderboard` selects only `user.id` and `user.name` (never `email` or `passwordHash`).
- **Vulnerabilities Found**: None in Phase 5 scope.
- **Runtime / Automated Tests**: `cd backend && npm test` — **33/33 passed** (`tests/predictions.test.js` 4/4); `cd frontend && npm run build` passed.

### Phase 4 — Real-Time WebSocket System
- **Scope**: `backend/src/websocket/matchSocket.js`, `frontend/src/hooks/useMatchSocket.js`, `backend/src/server.js`.
- **Checks Performed**:
  - Verified WebSocket upgrade enforces `FRONTEND_URL` origin check (`403`), `matchId` & `since` validation (`400`/`404`), JWT verification (`401` on invalid/expired tokens, optional `WS_REQUIRE_AUTH`), and `WS_MAX_CONNECTIONS` (`503`).
  - Verified `maxPayload: 16KB`, per-client incoming message rate limiting (`20` / `10s`), and Zod validation of incoming client frames.
  - Verified heartbeat ping/pong cleans up stale clients and room references.
  - Verified no private user data (emails, tokens, `passwordHash`) is included in `formatBallEvent()` broadcasts.
- **Vulnerabilities Found**: None in Phase 4 scope.
- **Runtime / Automated Tests**: `cd backend && npm test` — **29/29 passed** (`tests/websocket.test.js` 5/5); `cd frontend && npm run build` passed.

### Phase 3 — Database Design, Cricket Engine & Ball Simulator
- **Scope**: Prisma cricket models, `scoringEngine.js`, `match.service.js`, `demoSimulator.js`, `/api/matches` & `/api/matches/:id/balls` & `/api/matches/:id/simulate`.
- **Checks Performed**:
  - Verified `POST /api/matches/:id/simulate` is protected by `authenticate` + `requireRole('admin')` (`401` unauthenticated, `403` for `fan`).
  - Verified `Ball` enforces `@@unique([matchId, sequenceNumber])` and `recordNextBall()` runs inside `prisma.$transaction(...)` to prevent duplicate sequences under concurrency.
  - Verified `GET /api/matches/:id/balls?since=<seq>` validates `since` as a non-negative integer via Zod.
  - Verified `Prediction` has `@@unique([userId, matchId, inningsNumber, overNumber, predictionType])` to prevent duplicate predictions in the upcoming Predictions phase.
- **Vulnerabilities Found & Fixed During Phase 3 Review**:
  - Added PostgreSQL row-level lock (`SELECT id FROM matches WHERE id = ... FOR UPDATE`) inside `recordNextBall()`'s transaction so concurrent simulator ticks and admin `POST /api/matches/:id/simulate` calls serialize cleanly without `sequenceNumber` race conditions.
- **Runtime / Automated Tests**: `cd backend && npm test` — **24/24 passed**; live server + demo simulator smoke test passed; `cd frontend && npm run build` passed.

### Phase 2 — Authentication & Role-Based Authorization
- **Scope**: `User` model & `Role` enum, `signup`/`login` routes, `bcryptjs` hashing, `jsonwebtoken` HS256 verification, `authenticate`/`requireRole` middleware, auth rate limiter, and `prisma/seed.js`.
- **Checks Performed**:
  - Verified `signupUser()` always forces `role: 'fan'` and ignores client-supplied role fields.
  - Verified `sanitizeUser()` explicitly allowlists fields and never returns `passwordHash`.
  - Verified `loginUser()` returns generic `401 Invalid email or password` for both unknown emails and wrong passwords, with a dummy bcrypt compare to reduce timing leaks.
  - Verified `authenticate()` validates HS256 signature and `exp`, ignoring any client headers like `x-user-role`.
  - Verified `createAuthRateLimiter()` restricts auth endpoints to 10 requests / 15 min per IP by default.
  - Verified `prisma/seed.js` reads admin credentials solely from environment variables and never hardcodes secrets.
- **Vulnerabilities Found & Fixed During Phase 2 Review**:
  - Added UTF-8 72-byte check (`Buffer.byteLength(val, 'utf8') <= 72`) in `auth.validator.js` to prevent silent `bcrypt` truncation on multi-byte passwords.
  - Restricted JWT `role` claim in `authenticate()` to `'fan' | 'admin'`.
  - Added `await prisma.$disconnect()` on `SIGINT`/`SIGTERM` in `server.js` for clean DB connection teardown.
- **Runtime / Automated Tests**: `cd backend && npm test` (13/13 passed), live PostgreSQL smoke check passed, and `cd frontend && npm run build` passed.

### Phase 1 (App Foundation) — Backend & Frontend Initialization
- **Scope**: `backend/` Express + Prisma + Zod + Helmet/CORS/rate-limit setup; `frontend/` React + Vite + Tailwind shell; `backend/.env.example`, `frontend/.env.example`, `.gitignore`.
- **Checks Performed**:
  - Verified no `.env` files or secrets exist in tracked/created files (`backend/.env.example` uses placeholders only).
  - Verified `frontend/` only references `VITE_API_URL` (no backend secrets).
  - Verified `backend/src/config/env.js` validates `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET` at startup.
  - Verified `backend/src/app.js` applies `helmet()`, explicit `FRONTEND_URL` CORS, `express-rate-limit` (200/15m), and `100kb` JSON/urlencoded limits.
  - Verified `backend/src/middleware/errorHandler.js` suppresses stack traces in `production`.
- **Vulnerabilities Found**: None in Phase 1 scope.
- **Runtime / Automated Tests**: `cd backend && npm test` (2/2 passed: `/api/health` and 404); `cd frontend && npm run build` passed.

### Phase 0 — Documentation & Environment Configuration Foundation
- **Scope**: `.gitignore`, `backend/.env.example`, `frontend/.env.example`, `README.md`, `docs/SECURITY.md`.
- **Checks Performed**:
  - Verified `.gitignore` excludes all `.env*` files (while allowing `.env.example`), `node_modules/`, build outputs, logs, certificates, and local database files.
  - Verified `.env.example` files contain no real secrets, API keys, or credentials, and separate frontend public variables (`VITE_*`) from backend secrets.
  - Verified every expected environment variable is documented in `README.md`.
  - Verified `docs/SECURITY.md` covers all required security domains.
- **Vulnerabilities Found**: None (no application code exists yet).
- **Runtime / Automated Tests**: Not applicable in Phase 1 (documentation and template configuration only).
