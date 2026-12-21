# PROJECT_CONTEXT.md — Krikbuzz Live

> **Purpose**: Concise, always-current snapshot of **Krikbuzz Live – A Real-Time Cricket Match Centre with AI** for future AI sessions and contributors.
> **Last Updated**: 2026-12-21 (Documentation & Environment Foundation)

---

## 1. Current Implementation Status

- **Completed Phases**:
  - **Phase 0 / Foundation**: Mandatory security & environment configuration policy (`.gitignore`, `backend/.env.example`, `frontend/.env.example`, `docs/SECURITY.md`) and permanent documentation & knowledge-management system (`PROJECT_CONTEXT.md`, `README.md`, `docs/*`).
- **Implemented Features**: None yet (no application source code, database schema, API routes, or frontend components have been created).
- **Pending**: Waiting for the original Krikbuzz Live problem statement and approval to begin application implementation.

---

## 2. Current Technology Stack

- **Implemented**: Documentation & environment templates only.
- **Planned / Expected** (subject to problem statement & final confirmation):
  - **Frontend**: React (Vite)
  - **Backend**: Node.js, Express, WebSockets
  - **Database / ORM**: PostgreSQL with Prisma ORM
  - **Authentication**: JWT + `bcrypt` password hashing + server-side RBAC
  - **AI Integration**: Google Gemini API (`GEMINI_API_KEY`, server-side only)
  - **Caching / Pub-Sub (Optional)**: Redis (`REDIS_URL`)

---

## 3. Actual Project Architecture

### Implemented Architecture
- No runtime components exist yet. Only environment templates and documentation are present.

### Planned Architecture
- **React Client** communicates with **Backend API & WebSocket Server** over HTTPS/WSS.
- **Backend Server** handles REST APIs, WebSocket real-time ball/chat broadcasting, JWT/RBAC auth, Prisma transactions, and server-side Gemini AI calls.
- **PostgreSQL** stores persistent match, ball-by-ball, user, prediction, and chat data.

---

## 4. Current Folder Structure

```text
cricket-app/
├── .gitignore
├── README.md
├── PROJECT_CONTEXT.md
├── backend/
│   └── .env.example
├── frontend/
│   └── .env.example
└── docs/
    ├── ARCHITECTURE.md
    ├── DATABASE_DESIGN.md
    ├── API_DOCUMENTATION.md
    ├── WEBSOCKET_FLOW.md
    ├── AUTHENTICATION_FLOW.md
    ├── AI_INTEGRATION.md
    ├── SECURITY.md
    ├── DEVELOPMENT_LOG.md
    ├── TESTING.md
    ├── DEPLOYMENT.md
    └── INTERVIEW_PREPARATION.md
```

---

## 5. Existing API Contracts & Database Models

- **API Contracts**: None implemented yet. See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).
- **WebSocket Contracts**: None implemented yet. See [docs/WEBSOCKET_FLOW.md](docs/WEBSOCKET_FLOW.md).
- **Database Models**: None implemented yet. See [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md).

---

## 6. Important Environment Configuration Names

- **Backend (`backend/.env.example`)**: `NODE_ENV`, `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `REDIS_URL` (optional).
- **Frontend (`frontend/.env.example`)**: `VITE_API_URL`, `VITE_WS_URL`.
- **Rule**: Never commit `.env` files; never expose backend secrets to React; validate required backend env vars at startup.

---

## 7. Major Architectural & Security Decisions

1. **Security-First Policy**: Security controls (auth, RBAC, input validation, rate limiting, CORS, Helmet, prompt-injection defense, DB constraints) are built into every phase—never deferred to the end.
2. **Documentation-First Policy**: Every phase updates `README.md`, `PROJECT_CONTEXT.md`, `docs/DEVELOPMENT_LOG.md`, `docs/SECURITY.md`, and relevant technical docs.
3. **Contract Preservation**: Security and AI features must never break the original Krikbuzz Live API contract, ball message contract, or evaluation requirements.

---

## 8. Known Bugs & Unresolved Issues

- None yet (no application code implemented).

---

## 9. Pending Decisions & Next Tasks

- **Pending Decisions**:
  - Confirm exact folder naming (`backend/` & `frontend/` vs `server/` & `client/`).
  - Review the original Krikbuzz Live problem statement as the source of truth for exact API, WebSocket, scoring, prediction, and AI requirements.
- **Next Tasks**:
  1. Receive and review the original Krikbuzz Live problem statement.
  2. Finalize Prisma schema, API contracts, and WebSocket ball-event contract.
  3. Begin Phase 1 backend scaffolding (package setup, env validator, Express/Prisma/WebSocket foundation).

---

## 10. Critical Constraints (Must Not Be Broken)

1. Never break the original Krikbuzz Live API or WebSocket ball message contract.
2. Never trust client-supplied user IDs, roles, or scoring authority.
3. Never allow AI failures or timeouts to delay live scoring.
4. Never commit secrets or expose `GEMINI_API_KEY` / `JWT_SECRET` / `DATABASE_URL` to the frontend.
5. Never mark features or tests as complete unless actually implemented and executed.
