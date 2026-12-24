# Krikbuzz Live – A Real-Time Cricket Match Centre with AI

> **Current Phase**: Phase 8 – Complete Frontend & Full-Stack Integration (Completed)

## 1. Project Overview & Problem Statement

**Krikbuzz Live** is a full-stack, real-time cricket match centre designed to deliver live ball-by-ball scoring, interactive fan chat, match predictions, and AI-powered match insights.

*The original Krikbuzz Live problem statement will be linked/summarized here once provided.*

## 2. Main Features

### Implemented (Phases 0–3)
- **Backend Foundation**: Node.js + Express (ES modules), `GET /api/health` (`{ "status": "ok" }`), Prisma + PostgreSQL configuration, Zod validation middleware, Helmet, CORS (`FRONTEND_URL`), global rate limiting, body size limits, and centralized error handling.
- **Authentication & RBAC**: `User` model & `Role` enum (`fan`, `admin`), `POST /api/auth/signup`, `POST /api/auth/login`, `bcryptjs` hashing, `jsonwebtoken` HS256 verification, `authenticate` & `requireRole` middleware, brute-force rate limiting, protected `GET /api/admin/status`, and env-based admin seed (`npm run prisma:seed`).
- **Cricket Engine, DB Models & Demo Simulator**: Prisma models (`Match`, `Innings`, `Ball`, `Prediction`, `ChatMessage`), pure `scoringEngine.js`, transactional `match.service.js`, singleton endless `demo` simulator (`SIMULATOR_INTERVAL_MS`), `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`, and admin-only `POST /api/matches/:id/simulate`.
- **Real-Time WebSockets & Live Scoreboard**: Native `ws` server at `/ws?matchId=<id>&since=<seq>` with race-free missed-ball replay, heartbeat cleanup, React `useMatchSocket` hook, and live `LiveScoreboard` UI (runs, wickets, overs, run rate, extras, recent deliveries).
- **Predictions & Leaderboard**: `POST /api/matches/:id/predictions`, `GET /api/matches/:id/predictions/me`, `GET /api/matches/:id/leaderboard`, atomic over-start locking, over-completion scoring (`10` / `3` / `0` pts), and frontend `AuthBar`, `PredictionsPanel`, and `LeaderboardPanel`.
- **Real-Time Fan Chat & AI Moderation**: `POST /api/matches/:id/chat`, `GET /api/matches/:id/chat`, atomic 5-msg/10s per-user rate limiting, `moderation.service.js` (local filter + server-side Gemini moderation with HTTP `422` & safe fallback), WebSocket `{ type: "chat" }` broadcasting, and frontend `ChatPanel`.
- **AI Commentary & Ask the Match**: Non-blocking async ball commentary (`{ type: "commentary" }`), grounded `POST /api/matches/:id/ask` backed by PostgreSQL `computeMatchFacts()`, anti-hallucination & prompt-injection guardrails, and frontend `AskMatchPanel`.
- **Complete Full-Stack Frontend (`react-router-dom` + Tailwind CSS)**:
  - Main Dashboard (`/`), dedicated Match Centre (`/matches/:id` with Overview, Scorecard Breakdown, Predictions & Leaderboard, Fan Chat, and Ask AI tabs), Sign In (`/login`), Sign Up (`/signup`), Protected User Profile (`/profile`), and Admin Simulator Controls (`/admin`).
  - Role-aware navigation, logout, keyboard accessibility, `aria-live` status updates, and zero page reloads.
- **Security & Documentation**: `.gitignore`, `.env.example` templates, startup env validation, [docs/SECURITY.md](docs/SECURITY.md), [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), and [docs/REQUIREMENTS_CHECKLIST.md](docs/REQUIREMENTS_CHECKLIST.md).

### Planned (Optional / Future)
- Redis Pub/Sub & distributed rate limiting for multi-instance horizontal scaling.

## 3. Technology Stack

| Layer | Technology | Status | Why Selected |
| --- | --- | --- | --- |
| **Frontend** | React + Vite + Tailwind CSS | Implemented | Fast component-based UI and responsive utility styling. |
| **Backend** | Node.js + Express (ESM) | Implemented | Clean, high-concurrency REST and middleware pipeline. |
| **Database** | PostgreSQL + Prisma ORM | Configured | ACID transactions, relational integrity, and safe parameterized queries. |
| **Validation & Security** | Zod + Helmet + CORS + Rate Limit | Implemented | Strict input validation, security headers, and perimeter protection. |
| **Testing** | Vitest + Supertest | Implemented | Fast ES-module unit and HTTP integration testing. |
| **Real-Time** | Native WebSockets (`ws`) | Planned | Low-latency bidirectional push for live balls and chat. |
| **AI** | Google Gemini API | Planned | Server-side match insights grounded in trusted DB records. |
| **Scaling** | Redis | Planned | Distributed rate limiting and WebSocket Pub/Sub. |

## 4. Folder Structure

```text
cricket-app/
├── .gitignore
├── PROJECT_CONTEXT.md
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/env.js
│   │   ├── db/prisma.js
│   │   ├── middleware/
│   │   │   ├── errorHandler.js
│   │   │   └── validate.js
│   │   └── routes/
│   │       └── health.routes.js
│   └── tests/
│       └── health.test.js
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── components/
│       │   ├── layout/
│       │   │   ├── Header.jsx
│       │   │   └── Layout.jsx
│       │   ├── match/
│       │   │   └── ScoreboardPlaceholder.jsx
│       │   └── ui/
│       │       ├── Badge.jsx
│       │       ├── Button.jsx
│       │       ├── Card.jsx
│       │       └── StateDisplay.jsx
│       ├── pages/
│       │   └── MatchCentrePage.jsx
│       ├── services/
│       │   └── api.js
│       └── styles/
│           └── index.css
└── docs/
    ├── AI_INTEGRATION.md
    ├── API_DOCUMENTATION.md
    ├── ARCHITECTURE.md
    ├── AUTHENTICATION_FLOW.md
    ├── DATABASE_DESIGN.md
    ├── DEPLOYMENT.md
    ├── DEVELOPMENT_LOG.md
    ├── INTERVIEW_PREPARATION.md
    ├── REQUIREMENTS_CHECKLIST.md
    ├── SECURITY.md
    ├── TESTING.md
    └── WEBSOCKET_FLOW.md
```

## 5. Installation & Setup Instructions

### 1. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Populate `backend/.env` with your local `DATABASE_URL` and a strong `JWT_SECRET`. Never commit `.env` files.

### 2. Backend Setup & Run
```bash
cd backend
npm install
npx prisma generate
npm run dev
```

### 3. Frontend Setup & Run (in a separate terminal)
```bash
cd frontend
npm install
npm run dev
```

## 6. Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Runtime mode (`development`, `test`, or `production`). |
| `PORT` | Yes | `4000` | HTTP server port. |
| `FRONTEND_URL` | Yes | `http://localhost:5173` | Explicit allowed origin for CORS. |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string for Prisma. |
| `JWT_SECRET` | Yes | — | Strong random secret for JWT signing/verification (16+ chars, 32+ recommended in prod). |
| `GEMINI_API_KEY` | Optional (until AI phase) | `""` | Google Gemini API key (server-side only). |

### Frontend (`frontend/.env`)

> **Warning:** Never put backend secrets in `frontend/.env`. Only `VITE_*` public variables are allowed.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:4000/api` | Backend REST API base URL. |
| `VITE_WS_URL` | Optional (until WS phase) | `ws://localhost:4000` | Backend WebSocket URL. |

## 7. Commands

### Backend (`backend/`)
- `npm run dev` — Start development server with `nodemon`
- `npm start` — Start production server
- `npm test` — Run Vitest + Supertest test suite
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:migrate` — Run Prisma migrations

### Frontend (`frontend/`)
- `npm run dev` — Start Vite dev server (`http://localhost:5173`)
- `npm run build` — Build production bundle
- `npm run preview` — Preview production build

## 8. Documentation Index

- [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) — Current state & AI handoff context
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Technical architecture
- [docs/SECURITY.md](docs/SECURITY.md) — Security controls & phase audit log
- [docs/REQUIREMENTS_CHECKLIST.md](docs/REQUIREMENTS_CHECKLIST.md) — Phase-by-phase checklist
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) — Chronological change log
- [docs/TESTING.md](docs/TESTING.md) — Test strategy & results
