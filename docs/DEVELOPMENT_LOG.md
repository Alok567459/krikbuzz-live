# Development Log — Krikbuzz Live

Chronological record of every development phase, architectural decision, change, and test execution.

---

## 2026-12-27 — Phase 11: Scaling & Bonus Features (G1, G2, Bonus A–C)

### Phase & Goal
- Implement G1 Redis Pub/Sub multi-instance scaling, G2 AI innings summary (3 highlights), Bonus A wicket notifications, Bonus B PWA + offline stale scorecard, and Bonus C Voice Ask the Match.

### Changes Made
- **G1 (Redis Pub/Sub)**: Added `ioredis` (`backend/package.json`), `REDIS_URL` (`src/config/env.js`, `.env.example`), and `src/pubsub/redisPubSub.js` (`createEventBus` with dedupe, sequence ordering, disconnect local fallback, and reconnect). Wired `server.js`.
- **G2 (AI Innings Summary)**: Added `Innings.summary` (`prisma/schema.prisma`, migration `20261227000000_innings_summary`), `generateInningsSummary` & `createAsyncInningsSummaryHandler` (`src/services/ai.service.js`), `broadcastInningsSummary` (`src/websocket/matchSocket.js`), and UI display in `ScorecardBreakdown.jsx`.
- **Bonus A (Wicket Alerts)**: Added `frontend/src/utils/notifications.js`, permission button in `LiveScoreboard.jsx`, and `notifyWicket` hook trigger in `useMatchSocket.js`.
- **Bonus B (PWA & Offline)**: Added `frontend/public/manifest.webmanifest`, `icon.svg`, `sw.js`, SW registration in `main.jsx`, offline cache + `online`/`offline` resync in `App.jsx`, and stale banner in `LiveScoreboard.jsx`.
- **Bonus C (Voice Ask)**: Added `SpeechRecognition` voice input and optional `speechSynthesis` output in `AskMatchPanel.jsx`.
- **Tests**: Added `backend/tests/phase11ScalingAndBonus.test.js` (3 tests).

### Tests Performed
- `cd backend && npm test` — **50/50 passed** across 11 files.
- `cd frontend && npm run build` — Passed (`62 modules transformed`).

---

## 2026-12-24 — Phase 10: Production Deployment & Documentation

### Phase & Goal
- Prepare Krikbuzz Live for production deployment and public demonstration, complete `docs/WALKTHROUGH.md`, `docs/DEPLOYMENT.md`, and `README.md`, and run final validation.

### Changes Made
- **Backend**: Added `RUN_SIMULATOR` and `TRUST_PROXY` env flags (`src/config/env.js`, `src/app.js`, `src/server.js`, `.env.example`), `prisma:deploy` script (`package.json`), and `backend/Dockerfile`.
- **Deployment Configs**: Added `render.yaml` and `frontend/vercel.json`.
- **Documentation**: Created `docs/WALKTHROUGH.md`; updated `docs/DEPLOYMENT.md`, `README.md`, `docs/REQUIREMENTS_CHECKLIST.md`, `PROJECT_CONTEXT.md`, and `docs/DEVELOPMENT_LOG.md`.

### Tests Performed
- `cd backend && npm test` — **47/47 passed** across 10 files.
- `cd frontend && npm run build` — Passed (`61 modules transformed`).

---

## 2026-12-24 — Phase 9: Complete Testing, Security Audit & Performance Validation

### Phase & Goal
- Perform full QA, security audit, WebSocket 1/10/50 client latency benchmarking, restart persistence testing, dead code cleanup, and produce `docs/FINAL_TEST_REPORT.md`.

### Changes Made
- **Cleanup**: Removed unused `frontend/src/components/auth/AuthBar.jsx` and `frontend/src/components/match/ScoreboardPlaceholder.jsx`.
- **Tests**: Added `backend/tests/phase9Audit.test.js` (5 tests: CORS/payload/SQLi/prod-errors, 1/10/50 WS clients `< 1000ms`, and DB persistence across server restarts).
- **Docs**: Created `docs/FINAL_TEST_REPORT.md`; updated `docs/REQUIREMENTS_CHECKLIST.md`, `docs/TESTING.md`, `docs/SECURITY.md`, `PROJECT_CONTEXT.md`, and `docs/DEVELOPMENT_LOG.md`.

### Tests Performed
- `cd backend && npm test` — **47/47 passed** across 10 files.
- `cd frontend && npm run build` — Passed (`61 modules transformed`).
- `cd frontend && npm audit --omit=dev` — `0` vulnerabilities.
- `cd backend && npm audit --omit=dev` — `5` high advisories (`zod <4.6.6`, `prisma` CLI transitive deps), documented in `docs/FINAL_TEST_REPORT.md`.

---

## 2026-12-23 — Phase 8: Complete Frontend & Full-Stack Integration

### Phase & Goal
- Deliver the complete SPA frontend with `react-router-dom`, dedicated Dashboard, Match Centre, Auth, Profile, and Admin pages, real Scorecard breakdown, accessibility polish, and 10-step E2E integration testing.

### Changes Made
- **Dependencies**: Added `react-router-dom` to `frontend/package.json`.
- **Frontend**:
  - `src/context/AuthContext.jsx` & `src/components/auth/ProtectedRoute.jsx`: Centralized auth state and protected/role-gated routes.
  - `src/services/api.js`: Added `simulateMatchBall()` and `fetchAdminStatus()`.
  - `src/components/layout/Header.jsx` & `Layout.jsx`: Role-aware `NavLink` navigation, sign-out button, and accessible status badges.
  - `src/components/match/ScorecardBreakdown.jsx`: Real innings summary and over-by-over breakdown computed from persisted balls.
  - `src/pages/DashboardPage.jsx`, `MatchCentrePage.jsx`, `LoginPage.jsx`, `SignupPage.jsx`, `ProfilePage.jsx`, `AdminPage.jsx`, `src/App.jsx`: Full SPA routing (`/`, `/matches/:id`, `/login`, `/signup`, `/profile`, `/admin`).
- **Tests**: Added `backend/tests/e2eJourney.test.js` (10-step full-stack user journey).

### Tests Performed
- `cd backend && npm test` — **42/42 passed**.
- `cd frontend && npm run build` — Passed (`61 modules transformed`).

---

## 2026-12-23 — Phase 7: AI Commentary, Ask the Match & AI Guardrails

### Phase & Goal
- Implement non-blocking async AI ball commentary, grounded `POST /api/matches/:id/ask`, anti-hallucination/prompt-injection guardrails, and frontend `AskMatchPanel`.

### Changes Made
- **Backend**:
  - `src/services/ai.service.js`: Implemented `generateBallCommentary()`, `createAsyncBallCommentaryHandler()`, `computeMatchFacts()`, `answerFromFacts()`, and `askMatchQuestion()`.
  - `src/validators/ai.validator.js`, `src/controllers/ai.controller.js`, `src/routes/match.routes.js`: Added `POST /api/matches/:id/ask`.
  - `src/websocket/matchSocket.js` & `src/server.js`: Added `broadcastCommentary()` (`{ type: "commentary", ... }`) fired asynchronously after `broadcastBall()` without blocking live scoring.
- **Frontend**:
  - `src/services/api.js`: Added `askMatchQuestion()`.
  - `src/hooks/useMatchSocket.js`: Handled `{ type: "commentary", ... }` events to update ball commentary live.
  - `src/components/ai/AskMatchPanel.jsx` & `src/pages/MatchCentrePage.jsx`: Built Ask the Match UI (suggested questions, input, loading, error, empty state) and AI badge in commentary feed.
- **Tests**: Added `backend/tests/ai.test.js` (4 tests).

### Tests Performed
- `cd backend && npm test` — **41/41 passed**.
- `cd frontend && npm run build` — Passed (`42 modules transformed`).

---

## 2026-12-23 — Phase 6: Real-Time Fan Chat & AI Moderation

### Phase & Goal
- Implement match-specific real-time fan chat, atomic 5-msg/10s per-user rate limiting, dedicated AI/rule-based moderation (HTTP 422), WebSocket chat broadcasting, and frontend `ChatPanel`.

### Changes Made
- **Backend**:
  - `src/middleware/rateLimit.js`: Added `createUserChatRateLimiter({ maxMessages: 5, windowMs: 10000 })`.
  - `src/services/moderation.service.js`: Implemented `runLocalModeration()` and `moderateChatMessage()` (Gemini `gemini-2.0-flash` with 3s timeout & safe fallback).
  - `src/validators/chat.validator.js`, `src/services/chat.service.js`, `src/controllers/chat.controller.js`, `src/routes/match.routes.js`: Added `POST /api/matches/:id/chat` and `GET /api/matches/:id/chat`.
  - `src/websocket/matchSocket.js`, `src/app.js`, `src/server.js`: Added `broadcastChat()` (`{ type: 'chat', ... }`) and authenticated WS chat send.
- **Frontend**:
  - `src/services/api.js`: Added `fetchChatHistory()` and `postChatMessage()`, preserving HTTP `status` on errors.
  - `src/hooks/useMatchSocket.js`: Added `chatEvents` stream with ID deduplication.
  - `src/components/chat/ChatPanel.jsx` & `src/pages/MatchCentrePage.jsx`: Added live fan chat panel with sending, moderation, rate-limit, loading, empty, and connection states.
- **Tests**: Added `backend/tests/chat.test.js` (4 tests).

### Tests Performed
- `cd backend && npm test` — **37/37 passed**.
- `cd frontend && npm run build` — Passed (`41 modules transformed`).

---

## 2026-12-23 — Phase 5: Match Predictions & Leaderboard

### Phase & Goal
- Implement over-runs predictions (`0-5`, `6-10`, `11+`), atomic locking & scoring, leaderboard API, and frontend Prediction + Leaderboard UIs.

### Changes Made
- **Backend**:
  - `src/services/prediction.service.js`: Implemented `submitPrediction()` (match `FOR UPDATE` lock + DB unique constraint), `lockAndScoreOverPredictions()` (locks on first ball, settles on over completion with `status: 'pending'` guard), `getUserMatchPredictions()`, `getMatchLeaderboard()`, `getBucketForRuns()`, `scorePredictionBucket()`.
  - `src/validators/prediction.validator.js`, `src/controllers/prediction.controller.js`, `src/routes/match.routes.js`: Added `POST /api/matches/:id/predictions`, `GET /api/matches/:id/predictions/me`, and `GET /api/matches/:id/leaderboard`.
  - `src/services/match.service.js` & `src/websocket/matchSocket.js`: Integrated `lockAndScoreOverPredictions()` into `recordNextBall()` transaction and included `predictionScoredCount` in ball broadcasts.
- **Frontend**:
  - `src/services/api.js`: Added `signup`, `login`, `submitPrediction`, `fetchMyPredictions`, `fetchLeaderboard`.
  - `src/components/auth/AuthBar.jsx`, `src/components/predictions/PredictionsPanel.jsx`, `src/components/predictions/LeaderboardPanel.jsx`, `src/pages/MatchCentrePage.jsx`, `src/App.jsx`: Added fan sign-in/up bar, prediction selector, lock countdown, history, points, and auto-refreshing leaderboard.
- **Tests**: Added `backend/tests/predictions.test.js` (4 tests).

### Tests Performed
- `cd backend && npm test` — **33/33 passed**.
- `cd frontend && npm run build` — Passed (`40 modules transformed`).

---

## 2026-12-23 — Phase 4: Real-Time WebSocket System

### Phase & Goal
- Implement the native `ws` real-time WebSocket server (`/ws?matchId=<id>&since=<seq>`), race-free missed-event replay, React `useMatchSocket` hook, and live Scoreboard UI.

### Changes Made
- **Dependencies**: Added `ws` to `backend/package.json`.
- **Config**: Added `WS_REQUIRE_AUTH`, `WS_HEARTBEAT_INTERVAL_MS`, and `WS_MAX_CONNECTIONS` to `backend/src/config/env.js` and `backend/.env.example`.
- **Backend**:
  - `src/websocket/matchSocket.js`: Implemented `attachMatchWebSocketServer()` and `formatBallEvent()` with upgrade validation, JWT/Origin checks, connection/message limits, ping/pong heartbeat, and subscribe-first -> buffer -> DB replay -> drain-buffer logic.
  - `src/services/match.service.js`, `src/app.js`, `src/server.js`: Added post-commit `onBallCommitted` callback so simulator ticks and admin `/simulate` calls broadcast committed balls immediately.
- **Frontend**:
  - `src/services/api.js`: Added `fetchMatches()` and `fetchMatchBalls()`.
  - `src/hooks/useMatchSocket.js`: Implemented sequence-aware WebSocket hook with deduplication, exponential-backoff reconnect (`since`), and cleanup.
  - `src/components/match/LiveScoreboard.jsx`, `src/pages/MatchCentrePage.jsx`, `src/App.jsx`: Wired live scoreboard (runs, wickets, overs, run rate, extras, recent deliveries) and live commentary feed.
- **Tests**: Added `backend/tests/websocket.test.js` (5 tests including 50-client <1s benchmark and replay race test).

### Tests Performed
- `cd backend && npm test` — **29/29 passed** (`websocket.test.js` 5/5).
- `cd frontend && npm run build` — Passed (`37 modules transformed`).

---

## 2026-12-22 — Phase 3: Database Design, Cricket Engine & Ball Simulator

### Phase & Goal
- Implement the full cricket database schema, pure cricket scoring engine, singleton endless `demo` ball simulator, and match/ball REST APIs (independent of WebSocket layer).

### Changes Made
- **Database (`backend/prisma/`)**:
  - Updated `schema.prisma` with `Match`, `Innings`, `Ball`, `Prediction`, `ChatMessage` models and `MatchStatus`, `ExtraType`, `PredictionStatus` enums.
  - Applied migration `20261222150000_cricket_models` to PostgreSQL (`krikbuzz`) and regenerated Prisma Client.
- **Config**: Added `SIMULATOR_INTERVAL_MS` (default `3000`) to `src/config/env.js` and `backend/.env.example`.
- **New Backend Modules**:
  - `src/services/scoringEngine.js` — Pure cricket rules (`isLegalDelivery`, `formatOvers`, `calculateRunRate`, `computeNextBallPosition`, `calculateInningsScore`, `isInningsComplete`, `generateRealisticOutcome`).
  - `src/services/match.service.js` — Transactional `recordNextBall`, `ensureDemoMatch`, `listMatches`, `getBallsSince`, `simulateStep`.
  - `src/simulator/demoSimulator.js` — Singleton `startDemoSimulator`, `stopDemoSimulator`, `isDemoSimulatorRunning`.
  - `src/validators/match.validator.js`, `src/controllers/match.controller.js`, `src/routes/match.routes.js`.
- **Updated**: `src/app.js` (mounted `/api/matches`) and `src/server.js` (auto-starts/stops demo simulator).
- **Tests**: Added `tests/scoringEngine.test.js` (6 tests) and `tests/matches.test.js` (5 live PostgreSQL tests).

### Tests Performed
- `cd backend && npx prisma migrate deploy && npx prisma generate` — Passed.
- `cd backend && npm test` — **24/24 passed** (`health.test.js` 2, `auth.test.js` 11, `scoringEngine.test.js` 6, `matches.test.js` 5).

---

## 2026-12-22 — Phase 2: Authentication & Role-Based Authorization

### Phase & Goal
- Implement secure user signup, login, bcrypt password hashing, JWT authentication, and server-side RBAC (`fan` / `admin`) for Krikbuzz Live.

### Changes Made
- **Dependencies**: Added `bcryptjs` and `jsonwebtoken` to `backend/package.json`.
- **Database**: Added `Role` enum (`fan`, `admin`) and `User` model (`users` table) in `backend/prisma/schema.prisma`, plus env-based admin seed script `backend/prisma/seed.js` (`npm run prisma:seed`).
- **Config**: Added `JWT_EXPIRES_IN` (default `24h`) to `backend/src/config/env.js` and documented optional seed vars in `backend/.env.example`.
- **New Backend Modules**:
  - `src/utils/appError.js` (`AppError`)
  - `src/validators/auth.validator.js` (`signupSchema`, `loginSchema`)
  - `src/services/auth.service.js` (`signupUser`, `loginUser`, `sanitizeUser`, `signToken`, `normalizeEmail`)
  - `src/middleware/auth.js` (`authenticate`, `requireRole`)
  - `src/middleware/rateLimit.js` (`createAuthRateLimiter`)
  - `src/controllers/auth.controller.js` (`createAuthController`)
  - `src/routes/auth.routes.js` (`createAuthRoutes`)
- **Updated**: `src/app.js` (mounted `/api/auth` and protected `/api/admin/status`), `src/server.js`, `src/middleware/errorHandler.js` (handles `P2002` -> `409`).
- **Tests**: Updated `tests/health.test.js` and added `tests/auth.test.js` (11 test cases).

### Tests Performed
- `cd backend && npx prisma migrate deploy` — Applied `20261222000000_init_auth` to PostgreSQL (`krikbuzz`).
- `cd backend && npx prisma generate` — Passed.
- `cd backend && npm test` — 13/13 passed (`health.test.js` 2/2, `auth.test.js` 11/11).

---

## 2026-12-22 — Phase 1: Project Initialization & Foundation

### Phase & Goal
- Initialize the Node.js + Express backend (ESM, Prisma, Zod, security middleware, `GET /api/health`) and React + Vite + Tailwind CSS frontend shell.

### Changes Made
- **Backend (`backend/`)**:
  - `package.json`: Configured `"type": "module"`, scripts (`dev`, `start`, `test`, `prisma:*`), and dependencies (`express`, `@prisma/client`, `cors`, `helmet`, `express-rate-limit`, `zod`, `dotenv`, `prisma`, `vitest`, `supertest`, `nodemon`).
  - `prisma/schema.prisma`: Configured PostgreSQL datasource (`DATABASE_URL`) and `prisma-client-js` generator.
  - `src/config/env.js`: Added `loadEnv()` using Zod to validate `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY`.
  - `src/db/prisma.js`: Added shared `PrismaClient` singleton.
  - `src/middleware/validate.js`: Added `validateRequest()` Zod middleware for `body`, `query`, and `params`.
  - `src/middleware/errorHandler.js`: Added `notFoundHandler` and centralized `errorHandler` (suppresses stack traces in production).
  - `src/routes/health.routes.js`: Implemented `GET /api/health` returning `{ status: 'ok' }`.
  - `src/app.js` & `src/server.js`: Configured Helmet, strict CORS (`FRONTEND_URL`), global rate limiting, `100kb` body limits, and graceful shutdown.
  - `vitest.config.js` & `tests/health.test.js`: Added Supertest integration tests for `/api/health` and 404 handling.
  - `.env.example`: Aligned origin variable to `FRONTEND_URL`.
- **Frontend (`frontend/`)**:
  - `package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`, `src/styles/index.css`: Initialized React 18 + Vite + Tailwind CSS.
  - `src/services/api.js`: Added `fetchHealth()` using `VITE_API_URL`.
  - `src/components/ui/`: Added `Card`, `Badge`, `Button`, `LoadingState`, `EmptyState`, `ErrorState`.
  - `src/components/layout/`: Added `Header` (navigation + API status badge) and `Layout`.
  - `src/components/match/ScoreboardPlaceholder.jsx` & `src/pages/MatchCentrePage.jsx` & `src/App.jsx`: Built initial responsive Match Centre UI with loading/empty/error states.
- **Docs Updated**: `README.md`, `PROJECT_CONTEXT.md`, `docs/REQUIREMENTS_CHECKLIST.md`, `docs/TESTING.md`, `docs/SECURITY.md`, `docs/DEVELOPMENT_LOG.md`.

### Technical Decisions
- Used `FRONTEND_URL` in backend config for explicit CORS allowlisting.
- Added `"browserslist": ["defaults"]` in `frontend/package.json` and `css.postcss.plugins: []` in `backend/vitest.config.js` so builds/tests stay self-contained within each package directory.

### Tests Performed
- `cd backend && npx prisma generate` — Passed.
- `cd backend && npm test` — 2/2 tests passed (`tests/health.test.js`).
- `cd frontend && npm run build` — Passed (`vite build`).

---

## 2026-12-21 — Phase 0: Security Policy, Environment Foundation & Documentation System

### Phase & Goal
- Establish mandatory security & environment configuration policy and create the permanent documentation and knowledge-management system before writing application code.

### Changes Made
- **Created**:
  - `.gitignore` — Excludes `.env*` (allowing `.env.example`), `node_modules/`, build outputs, logs, local DB files, and keys.
  - `backend/.env.example` — Backend environment variable template (`NODE_ENV`, `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, optional `REDIS_URL`).
  - `frontend/.env.example` — Frontend public environment variable template (`VITE_API_URL`, `VITE_WS_URL`).
  - `PROJECT_CONTEXT.md` — Concise context snapshot for future AI sessions.
  - `README.md` — Main project documentation with setup, environment variables, and status.
  - `docs/SECURITY.md` — Security architecture, threat mitigations, and Phase 1 audit log.
  - `docs/ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/API_DOCUMENTATION.md`, `docs/WEBSOCKET_FLOW.md`, `docs/AUTHENTICATION_FLOW.md`, `docs/AI_INTEGRATION.md`, `docs/TESTING.md`, `docs/DEPLOYMENT.md`, `docs/INTERVIEW_PREPARATION.md`, `docs/DEVELOPMENT_LOG.md`.

### Technical Decisions
- Keep backend secrets strictly isolated from React (`frontend/.env.example` only allows `VITE_*` public URLs).
- Enforce fail-fast startup environment validation in the backend when implementation begins.
- Clearly separate **Implemented**, **Planned**, and **Pending Decisions** in all docs until the original problem statement is reviewed.

### Tests Performed
- Verified directory and file creation via filesystem listing.
- No application code or automated test suites exist yet.

### Git Commit Reference
- Not committed yet (workspace not initialized with Git).
