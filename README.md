# Krikbuzz Live – A Real-Time Cricket Match Centre with AI

> **Current Phase**: Phase 11 – Scaling & Bonus Features Completed (50/50 backend tests passing)

## 1. Project Overview

**Krikbuzz Live** is a full-stack, real-time cricket match centre featuring an always-live simulated cricket match, native WebSocket (`ws`) ball broadcasting with race-free missed-event replay, over-by-over fan predictions and leaderboard, moderated real-time fan chat, and grounded Gemini AI commentary & Q&A.

## 2. Main Features

- **Authentication & RBAC**: `POST /api/auth/signup`, `POST /api/auth/login`, `bcryptjs` hashing, `HS256` JWT verification, server-side `fan`/`admin` roles, and env-based admin seed (`npm run prisma:seed`).
- **Cricket Scoring Engine & Endless Demo Simulator**: Pure cricket rules (`wide`/`no_ball` illegal, `bye`/`leg_bye` legal, `"X.Y"` overs, run rate, extras, boundaries, wickets) and singleton endless `demo` match simulator persisting every ball to PostgreSQL.
- **Real-Time WebSockets (`ws`)**: `/ws?matchId=<id>&since=<seq>` with origin/JWT validation, heartbeat cleanup, and race-free `subscribe-first → buffer → replay → drain-buffer` reconnection.
- **Predictions & Leaderboard**: Over-run buckets (`0-5`, `6-10`, `11+`), atomic over-start locking, over-completion settlement (`10` / `3` / `0` pts), and live leaderboard.
- **Real-Time Fan Chat & AI Moderation**: `POST /api/matches/:id/chat` with atomic `5 msgs / 10s` per-user rate limit, local + Gemini moderation (`422`), and WebSocket chat broadcasting.
- **AI Commentary, Innings Summary & Ask the Match**: Non-blocking async ball commentary (`{ type: "commentary" }`), grounded 3-highlight AI innings summaries (`{ type: "innings_summary" }`), grounded `POST /api/matches/:id/ask` with Voice Ask (`SpeechRecognition`), and prompt-injection/anti-hallucination guardrails.
- **PWA, Offline Scorecard & Wicket Alerts**: Web app manifest + service worker (`sw.js`), offline last-synced scorecard with explicit stale indicator & auto-resync, and browser wicket push notifications.
- **Redis Pub/Sub Scaling**: Optional multi-instance event bus (`REDIS_URL` + `ioredis`) with deduplication, sequence ordering, and disconnect fallback.
- **Complete SPA Frontend**: React 18 + Vite + Tailwind CSS + `react-router-dom` with Dashboard (`/`), Match Centre (`/matches/:id`), Scorecard Breakdown, Auth pages (`/login`, `/signup`), Protected Profile (`/profile`), and Admin Simulator (`/admin`).

## 3. Technology Stack

| Layer | Technology | Why Selected |
| --- | --- | --- |
| **Frontend** | React 18 + Vite + Tailwind CSS + `react-router-dom` | Fast SPA routing, responsive mobile-first UI, utility styling. |
| **Backend** | Node.js 20 + Express (ESM) | High-concurrency REST API & middleware pipeline. |
| **Real-Time** | Native WebSockets (`ws`) | Low-latency `/ws` endpoint with custom replay & buffer control. |
| **Database** | PostgreSQL + Prisma ORM | ACID transactions, row locking (`FOR UPDATE`), unique constraints. |
| **Auth & Security** | `bcryptjs` + `jsonwebtoken` + Zod + Helmet + CORS + Rate Limit | Secure hashing, stateless RBAC, strict input validation, perimeter hardening. |
| **AI** | Google Gemini API (`gemini-2.0-flash`) + Deterministic Fallback | Server-side grounded insights & moderation that never block live scoring. |
| **Testing** | Vitest + Supertest | Fast ES-module unit, WebSocket, PostgreSQL, and E2E integration tests. |

## 4. Architecture

```mermaid
flowchart LR
    Client["React Client (HTTPS / WSS)"]
    API["Express REST API"]
    WS["Native ws Server (/ws)"]
    Sim["Demo Ball Simulator"]
    AI["Gemini AI Service"]
    DB["PostgreSQL (Prisma)"]

    Client -->|REST + JWT| API
    Client <-->|Ball, Chat & Commentary| WS
    Sim -->|Tx + FOR UPDATE| DB
    API -->|Prisma Queries| DB
    WS -->|Replay| DB
    Sim -->|Post-Commit| WS
    API -->|Async / Grounded| AI
```

See [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) for a deep-dive into every subsystem.

## 5. Folder Structure

```text
cricket-app/
├── .gitignore
├── PROJECT_CONTEXT.md
├── README.md
├── render.yaml
├── backend/
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   ├── vitest.config.js
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.js
│   │   └── migrations/
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/env.js
│   │   ├── controllers/
│   │   ├── db/prisma.js
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── simulator/demoSimulator.js
│   │   ├── utils/appError.js
│   │   ├── validators/
│   │   └── websocket/matchSocket.js
│   └── tests/
├── frontend/
│   ├── .env.example
│   ├── vercel.json
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── context/AuthContext.jsx
│       ├── hooks/useMatchSocket.js
│       ├── services/api.js
│       ├── components/
│       └── pages/
└── docs/
    ├── AI_INTEGRATION.md
    ├── API_DOCUMENTATION.md
    ├── ARCHITECTURE.md
    ├── AUTHENTICATION_FLOW.md
    ├── DATABASE_DESIGN.md
    ├── DEPLOYMENT.md
    ├── DEVELOPMENT_LOG.md
    ├── FINAL_TEST_REPORT.md
    ├── INTERVIEW_PREPARATION.md
    ├── REQUIREMENTS_CHECKLIST.md
    ├── SECURITY.md
    ├── TESTING.md
    ├── WALKTHROUGH.md
    └── WEBSOCKET_FLOW.md
```

## 6. Prerequisites

- Node.js `v20+` and npm `v10+`
- PostgreSQL `14+` running locally (or managed PostgreSQL URL)
- Optional: Google Gemini API key (`GEMINI_API_KEY`) for live LLM commentary/Q&A/moderation

## 7. Installation & Environment Setup

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update `backend/.env` with your `DATABASE_URL` and a strong `JWT_SECRET` (`openssl rand -base64 48`). Never commit `.env` files.

### Backend Variables (`backend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | `development`, `test`, or `production` |
| `PORT` | Yes | `4000` | HTTP & WebSocket server port |
| `FRONTEND_URL` | Yes | `http://localhost:5173` | Allowed origin for CORS & WS |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `JWT_SECRET` | Yes | — | Secret for signing/verifying JWTs (32+ chars in prod) |
| `JWT_EXPIRES_IN` | Yes | `24h` | JWT expiration duration |
| `SIMULATOR_INTERVAL_MS` | Yes | `3000` | Demo simulator tick interval (ms) |
| `RUN_SIMULATOR` | No | `true` | Enable/disable simulator per instance |
| `TRUST_PROXY` | No | `false` | Set `true` behind reverse proxies in prod |
| `WS_REQUIRE_AUTH` | No | `false` | Require JWT on `/ws` handshake |
| `WS_HEARTBEAT_INTERVAL_MS` | No | `30000` | WS ping/pong interval (ms) |
| `WS_MAX_CONNECTIONS` | No | `500` | Max concurrent WS connections |
| `GEMINI_API_KEY` | No | `""` | Server-side Gemini API key (optional; safe fallback when empty) |

### Frontend Variables (`frontend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:4000/api` | Backend REST API URL |
| `VITE_WS_URL` | Yes | `ws://localhost:4000` | Backend WebSocket URL |

## 8. Database Setup & Migration Commands

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
# Optional: seed an admin account (requires ADMIN_EMAIL & 12+ char ADMIN_PASSWORD in backend/.env)
npm run prisma:seed
```

## 9. Development Commands

```bash
# Terminal 1: Backend (auto-starts demo simulator)
cd backend && npm run dev

# Terminal 2: Frontend
cd frontend && npm run dev
```

## 10. Testing Instructions

```bash
# Backend unit, PostgreSQL, WebSocket (1/10/50 clients), AI, and 10-step E2E tests
cd backend && npm test

# Frontend production build verification
cd frontend && npm run build
```

## 11. Deployment & Demo URL

- **Deployment Guide**: See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [render.yaml](render.yaml).
- **Demo URL**: *Not yet deployed to a public host from this local workspace (ready for Render / Railway / Vercel deployment via `render.yaml` and `frontend/vercel.json`).*

## 12. Documentation Index

- [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) — End-to-end system walkthrough
- [docs/FINAL_TEST_REPORT.md](docs/FINAL_TEST_REPORT.md) — Phase 9 audit, latency & test report
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Production deployment guide
- [docs/SECURITY.md](docs/SECURITY.md) — Security architecture & phase audit log
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — REST API reference
- [docs/WEBSOCKET_FLOW.md](docs/WEBSOCKET_FLOW.md) — WebSocket & replay specification
- [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) — AI session handoff context
