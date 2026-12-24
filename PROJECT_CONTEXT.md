# PROJECT_CONTEXT.md — Krikbuzz Live

> **Purpose**: Concise, always-current snapshot of **Krikbuzz Live – A Real-Time Cricket Match Centre with AI** for future AI sessions and contributors.
> **Last Updated**: 2026-12-23 (Phase 8 Completed)

---

## 1. Current Implementation Status

- **Completed Phases**:
  - **Phase 0–7**: Security & docs foundation, Express + Prisma + JWT/RBAC, cricket scoring engine + endless `demo` simulator, native `ws` server with race-free replay, over predictions & leaderboard, moderated fan chat (5/10s), and async AI ball commentary + grounded Ask the Match.
  - **Phase 8**: Complete SPA frontend (`react-router-dom`) with Dashboard (`/`), Match Centre (`/matches/:id` with Overview, ScorecardBreakdown, Predictions, Chat, Ask AI), Login/Signup, Protected Profile & Admin Simulator pages, accessibility polish, and 10-step E2E test (`e2eJourney.test.js`).
- **Not Yet Implemented**: Optional Redis horizontal scaling & production deployment hardening.

---

## 2. Current Technology Stack

- **Frontend**: React 18 + Vite 6 + Tailwind CSS 3 (JavaScript, ESM).
- **Backend**: Node.js 20 + Express 4 (ESM), Prisma 6 + PostgreSQL (`krikbuzz`), `ws` (WebSockets), `bcryptjs`, `jsonwebtoken`, Zod, Helmet, `cors`, `express-rate-limit`, `dotenv`, Gemini REST API (`gemini-2.0-flash` with deterministic fallback).
- **Testing**: Vitest + Supertest (`41/41` tests passing across 8 suites).
- **Optional / Planned**: Redis (for multi-instance Pub/Sub & distributed rate limiting).

---

## 3. Actual Project Architecture

- **Backend (`backend/`)**:
  - `src/config/env.js`: Fail-fast Zod validation of `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SIMULATOR_INTERVAL_MS`, `WS_REQUIRE_AUTH`, `WS_HEARTBEAT_INTERVAL_MS`, `WS_MAX_CONNECTIONS`, `GEMINI_API_KEY`.
  - `src/app.js`: Express app with Helmet, strict `FRONTEND_URL` CORS, global rate limiter (200 req / 15 min), `100kb` body limits, `/api/health`, `/api/auth`, `/api/matches`, `/api/admin/status`, 404 handler, and centralized `errorHandler`.
  - `src/server.js`: Starts HTTP server, attaches `matchSocket` (`/ws`), auto-starts singleton `demoSimulator`, fires async AI ball commentary, and handles `SIGINT`/`SIGTERM` (stops simulator, closes WS, disconnects Prisma).
  - `src/db/prisma.js`: Shared `PrismaClient` singleton.
  - `src/middleware/`: `auth.js` (`authenticate`, `requireRole`), `validate.js` (`validateRequest`), `rateLimit.js` (`createAuthRateLimiter`, `createUserChatRateLimiter`), `errorHandler.js`.
  - `src/services/`: `auth.service.js`, `scoringEngine.js`, `match.service.js`, `prediction.service.js`, `moderation.service.js`, `chat.service.js`, `ai.service.js`.
  - `src/simulator/demoSimulator.js`: Singleton `demo` match ball simulator.
  - `src/websocket/matchSocket.js`: Native `ws` server with origin/JWT/matchId/since validation, heartbeat, and race-free replay.
- **Frontend (`frontend/`)**:
  - `src/services/api.js`: REST client for health, auth, matches, balls, predictions, leaderboard, chat, and Ask the Match.
  - `src/hooks/useMatchSocket.js`: Sequence-aware WebSocket hook with auto-reconnect, deduplication, live commentary updates, and chat events.
  - `src/App.jsx` & `src/pages/MatchCentrePage.jsx`: Live Match Centre, Predictions, Leaderboard, Fan Chat, and AI Insights (`AskMatchPanel`).

---

## 4. Existing API & Database Contracts

- **REST APIs**:
  - `GET /api/health` → `200` `{ "status": "ok" }`
  - `POST /api/auth/signup` → `201` `{ token, user }` (forces `role: "fan"`, excludes `passwordHash`)
  - `POST /api/auth/login` → `200` `{ token, user }`
  - `GET /api/admin/status` → `200` `{ status: "ok", role: "admin" }` (admin JWT required)
  - `GET /api/matches` → `200` `{ matches: [...] }`
  - `GET /api/matches/:id/balls?since=<seq>` → `200` `{ balls: [...] }` (ascending `sequenceNumber > since`)
  - `POST /api/matches/:id/simulate` → `201` `{ ball, innings, match, predictionScoredCount }` (admin JWT required)
  - `POST /api/matches/:id/predictions` → `201` `{ prediction }` (JWT required)
  - `GET /api/matches/:id/predictions/me` → `200` `{ predictions: [...] }` (JWT required)
  - `GET /api/matches/:id/leaderboard` → `200` `{ leaderboard: [...] }`
  - `POST /api/matches/:id/chat` → `201` `{ message }` (JWT required, 5 msgs/10s, AI moderation `422`)
  - `GET /api/matches/:id/chat?limit=50` → `200` `{ messages: [...] }`
  - `POST /api/matches/:id/ask` → `200` `{ answer }`
- **WebSocket**: `/ws?matchId=<id>&since=<seq>` (broadcasts `{ type: 'ball', seq, ... }`, `{ type: 'chat', ... }`, `{ type: 'commentary', ... }`).
- **Database (`backend/prisma/schema.prisma`)**:
  - Models: `User`, `Match` (`cycle`, `currentCycleStartSeq`), `Innings`, `Ball` (`@@unique([matchId, sequenceNumber])`), `Prediction` (`@@unique([userId, matchId, cycle, inningsNumber, overNumber, predictionType])`), `ChatMessage`.
  - Migrations applied: `20261222000000_init_auth`, `20261222150000_cricket_models`, `20261223143000_demo_prediction_cycle`.

---

## 5. Important Environment Configuration Names

- **Backend (`backend/.env`)**: `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SIMULATOR_INTERVAL_MS`, `WS_REQUIRE_AUTH`, `WS_HEARTBEAT_INTERVAL_MS`, `WS_MAX_CONNECTIONS`, `GEMINI_API_KEY`, optional `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` (for `npm run prisma:seed`).
- **Frontend (`frontend/.env`)**: `VITE_API_URL`, `VITE_WS_URL`.

---

## 6. Next Development Tasks & Critical Constraints

- **Next**: Optional Redis horizontal scaling & production deployment hardening (or Detailed Scorecard tab / Admin UI if desired).
- **Critical Constraints**:
  1. Never break the original Krikbuzz Live API or WebSocket ball message contract.
  2. Never trust client-supplied user IDs, roles, or scoring authority.
  3. Never allow AI failures or timeouts to delay live scoring.
  4. Never expose backend secrets to React or commit `.env` files.
  5. Keep `PROJECT_CONTEXT.md`, `docs/DEVELOPMENT_LOG.md`, `docs/SECURITY.md`, and `docs/REQUIREMENTS_CHECKLIST.md` updated after every phase.
