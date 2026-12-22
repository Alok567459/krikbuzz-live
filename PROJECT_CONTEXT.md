# PROJECT_CONTEXT.md — Krikbuzz Live

> **Purpose**: Concise, always-current snapshot of **Krikbuzz Live – A Real-Time Cricket Match Centre with AI** for future AI sessions and contributors.
> **Last Updated**: 2026-12-22 (Phase 1 Completed)

---

## 1. Current Implementation Status

- **Completed Phases**:
  - **Phase 0**: Security & environment policy, `.gitignore`, `.env.example` templates, and permanent `docs/` knowledge base.
  - **Phase 1**: Backend Express + Prisma + Zod + Helmet/CORS/rate-limit foundation (`GET /api/health`), React + Vite + Tailwind CSS responsive UI shell, health test, and frontend build.
  - **Phase 2**: Authentication & RBAC (`User` model, `Role` enum `fan`/`admin`, `POST /api/auth/signup`, `POST /api/auth/login`, `bcryptjs`, `jsonwebtoken`, `authenticate`/`requireRole` middleware, protected `GET /api/admin/status`, auth rate limiter, env-based admin seed script).
  - **Phase 3**: Full Prisma schema (`Match`, `Innings`, `Ball`, `Prediction`, `ChatMessage`), pure `scoringEngine.js`, transactional `match.service.js`, singleton endless `demo` simulator (`SIMULATOR_INTERVAL_MS=3000`), `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`, and admin-only `POST /api/matches/:id/simulate`.
- **Not Yet Implemented**: WebSockets (`ws`), frontend match/auth/chat/prediction UIs, predictions APIs, fan chat, and Gemini AI integration.

---

## 2. Current Technology Stack

- **Frontend**: React 18 + Vite 6 + Tailwind CSS 3 (JavaScript, ESM).
- **Backend**: Node.js 20 + Express 4 (ESM), Prisma 6 + PostgreSQL, Zod, Helmet, `cors`, `express-rate-limit`, `dotenv`.
- **Testing**: Vitest + Supertest (`backend/tests/health.test.js`).
- **Planned**: `ws` (WebSockets), `bcryptjs` + `jsonwebtoken`, `@google/genai` (Gemini), Redis (for horizontal scaling).

---

## 3. Actual Project Architecture

- **Backend (`backend/`)**:
  - `src/config/env.js`: Fail-fast Zod validation of `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`.
  - `src/app.js`: Express app with Helmet, strict `FRONTEND_URL` CORS, global rate limiter (200 req / 15 min), `100kb` body limits, `/api/health` route, 404 handler, and centralized `errorHandler`.
  - `src/server.js`: Loads validated env, starts HTTP server, handles `SIGINT`/`SIGTERM` graceful shutdown.
  - `src/db/prisma.js`: Shared `PrismaClient` singleton.
  - `src/middleware/validate.js`: Reusable `validateRequest({ body, query, params })` Zod middleware.
- **Frontend (`frontend/`)**:
  - `src/services/api.js`: Calls `${VITE_API_URL}/health`.
  - `src/App.jsx` & `src/pages/MatchCentrePage.jsx`: Checks backend health on load, renders `LoadingState` / `ErrorState` / `EmptyState`, and displays the responsive `Layout`, `Header`, and `ScoreboardPlaceholder`.

---

## 4. Existing API & Database Contracts

- **API**: `GET /api/health` → `200 OK` `{ "status": "ok" }`.
- **Database**: `backend/prisma/schema.prisma` configured with PostgreSQL provider; no domain models yet.

---

## 5. Important Environment Configuration Names

- **Backend (`backend/.env`)**: `NODE_ENV`, `PORT`, `FRONTEND_URL`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`.
- **Frontend (`frontend/.env`)**: `VITE_API_URL`, `VITE_WS_URL`.

---

## 6. Next Development Tasks & Critical Constraints

- **Next**: Review original Krikbuzz Live problem statement (if provided) and implement Phase 2 (Database schema + Authentication & RBAC).
- **Critical Constraints**:
  1. Never break the original Krikbuzz Live API or WebSocket ball message contract.
  2. Never expose backend secrets to React or commit `.env` files.
  3. Keep `PROJECT_CONTEXT.md`, `docs/DEVELOPMENT_LOG.md`, `docs/SECURITY.md`, and `docs/REQUIREMENTS_CHECKLIST.md` updated after every phase.
