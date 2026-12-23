# PROJECT_CONTEXT.md — Krikbuzz Live

> **Purpose**: Concise, always-current snapshot of **Krikbuzz Live – A Real-Time Cricket Match Centre with AI** for future AI sessions and contributors.
> **Last Updated**: 2026-12-23 (Phase 7 Completed)

---

## 1. Current Implementation Status

- **Completed Phases**:
  - **Phase 0**: Security & environment policy, `.gitignore`, `.env.example` templates, and permanent `docs/` knowledge base.
  - **Phase 1**: Backend Express + Prisma + Zod + Helmet/CORS/rate-limit foundation (`GET /api/health`), React + Vite + Tailwind CSS responsive UI shell, health test, and frontend build.
  - **Phase 2**: Authentication & RBAC (`User` model, `Role` enum `fan`/`admin`, `POST /api/auth/signup`, `POST /api/auth/login`, `bcryptjs`, `jsonwebtoken`, `authenticate`/`requireRole` middleware, protected `GET /api/admin/status`, auth rate limiter, env-based admin seed script).
  - **Phase 3**: Full Prisma schema (`Match`, `Innings`, `Ball`, `Prediction`, `ChatMessage`), pure `scoringEngine.js`, transactional `match.service.js` with `SELECT ... FOR UPDATE` row lock, singleton endless `demo` simulator (`SIMULATOR_INTERVAL_MS=3000`), `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`, and admin-only `POST /api/matches/:id/simulate`.
  - **Phase 4**: Native `ws` WebSocket server (`/ws?matchId=<id>&since=<seq>`), race-free subscribe-first/buffer/replay/drain-buffer, heartbeat & limits, React `useMatchSocket` hook, and live `LiveScoreboard` UI.
  - **Phase 5**: Over-runs predictions (`0-5`, `6-10`, `11+`), `POST /api/matches/:id/predictions`, `GET /api/matches/:id/predictions/me`, `GET /api/matches/:id/leaderboard`, atomic over-start locking and over-end scoring (10/3/0 pts), `demo` cycle tracking, and frontend `AuthBar`, `PredictionsPanel`, and `LeaderboardPanel`.
  - **Phase 6**: Match-specific fan chat (`POST /api/matches/:id/chat`, `GET /api/matches/:id/chat`), atomic 5-msg/10s per-user rate limiter, dedicated AI moderation service (`moderation.service.js`, HTTP 422, safe fallback), WebSocket `{ type: 'chat' }` broadcasting, and frontend `ChatPanel`.
  - **Phase 7**: Async non-blocking AI ball commentary (`ai.service.js`, `{ type: 'commentary' }` WS event), grounded `POST /api/matches/:id/ask`, anti-hallucination & prompt-injection guardrails, and frontend `AskMatchPanel`.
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
