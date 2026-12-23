# PROJECT_CONTEXT.md — Krikbuzz Live

> **Purpose**: Concise, always-current snapshot of **Krikbuzz Live – A Real-Time Cricket Match Centre with AI** for future AI sessions and contributors.
> **Last Updated**: 2026-12-23 (Phase 6 Completed)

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
- **Not Yet Implemented**: Grounded Gemini AI match commentary & Q&A insights (Phase 7).

---

## 2. Current Technology Stack

- **Frontend**: React 18 + Vite 6 + Tailwind CSS 3 (JavaScript, ESM).
- **Backend**: Node.js 20 + Express 4 (ESM), Prisma 6 + PostgreSQL (`krikbuzz`), `bcryptjs`, `jsonwebtoken`, Zod, Helmet, `cors`, `express-rate-limit`, `dotenv`.
- **Testing**: Vitest + Supertest (`24/24` tests passing across 4 suites).
- **Planned**: `ws` (WebSockets), `@google/genai` (Gemini), Redis (for horizontal scaling).

---

## 3. Actual Project Architecture

- **Backend (`backend/`)**:
  - `src/config/env.js`: Fail-fast Zod validation of `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SIMULATOR_INTERVAL_MS`, `GEMINI_API_KEY`.
  - `src/app.js`: Express app with Helmet, strict `FRONTEND_URL` CORS, global rate limiter (200 req / 15 min), `100kb` body limits, `/api/health`, `/api/auth`, `/api/matches`, `/api/admin/status`, 404 handler, and centralized `errorHandler`.
  - `src/server.js`: Starts HTTP server, auto-starts singleton `demoSimulator`, handles `SIGINT`/`SIGTERM` (stops simulator + disconnects Prisma).
  - `src/db/prisma.js`: Shared `PrismaClient` singleton.
  - `src/middleware/`: `auth.js` (`authenticate`, `requireRole`), `validate.js` (`validateRequest`), `rateLimit.js` (`createAuthRateLimiter`), `errorHandler.js`.
  - `src/services/`: `auth.service.js`, `scoringEngine.js`, `match.service.js`.
  - `src/simulator/demoSimulator.js`: Singleton `demo` match ball simulator.
- **Frontend (`frontend/`)**:
  - `src/services/api.js`: Calls `${VITE_API_URL}/health`.
  - `src/App.jsx` & `src/pages/MatchCentrePage.jsx`: Checks backend health on load, renders `LoadingState` / `ErrorState` / `EmptyState`, and displays the responsive `Layout`, `Header`, and `ScoreboardPlaceholder`.

---

## 4. Existing API & Database Contracts

- **REST APIs**:
  - `GET /api/health` → `200` `{ "status": "ok" }`
  - `POST /api/auth/signup` → `201` `{ token, user }` (forces `role: "fan"`, excludes `passwordHash`)
  - `POST /api/auth/login` → `200` `{ token, user }`
  - `GET /api/admin/status` → `200` `{ status: "ok", role: "admin" }` (admin JWT required)
  - `GET /api/matches` → `200` `{ matches: [...] }`
  - `GET /api/matches/:id/balls?since=<seq>` → `200` `{ balls: [...] }` (ascending `sequenceNumber > since`)
  - `POST /api/matches/:id/simulate` → `201` `{ ball, innings, match }` (admin JWT required)
- **Database (`backend/prisma/schema.prisma`)**:
  - Models: `User`, `Match`, `Innings`, `Ball` (`@@unique([matchId, sequenceNumber])`), `Prediction` (`@@unique([userId, matchId, inningsNumber, overNumber, predictionType])`), `ChatMessage`.
  - Migrations applied: `20261222000000_init_auth`, `20261222150000_cricket_models`.

---

## 5. Important Environment Configuration Names

- **Backend (`backend/.env`)**: `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SIMULATOR_INTERVAL_MS`, `GEMINI_API_KEY`, optional `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` (for `npm run prisma:seed`).
- **Frontend (`frontend/.env`)**: `VITE_API_URL`, `VITE_WS_URL`.

---

## 6. Next Development Tasks & Critical Constraints

- **Next**: Phase 4 — Native WebSocket (`ws`) broadcasting & reconnection replay (awaiting Phase 4 specification / exact WebSocket contract).
- **Critical Constraints**:
  1. Never break the original Krikbuzz Live API or WebSocket ball message contract.
  2. Never trust client-supplied user IDs, roles, or scoring authority.
  3. Never allow AI failures or timeouts to delay live scoring.
  4. Never expose backend secrets to React or commit `.env` files.
  5. Keep `PROJECT_CONTEXT.md`, `docs/DEVELOPMENT_LOG.md`, `docs/SECURITY.md`, and `docs/REQUIREMENTS_CHECKLIST.md` updated after every phase.
