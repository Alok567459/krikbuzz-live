# Krikbuzz Live – A Real-Time Cricket Match Centre with AI

> **Current Phase**: Documentation & Environment Foundation (No application code implemented yet)

## 1. Project Overview & Problem Statement

**Krikbuzz Live** is a full-stack, real-time cricket match centre designed to deliver live ball-by-ball scoring, interactive fan chat, match predictions, and AI-powered match insights.

*The original Krikbuzz Live problem statement will be incorporated here as the single source of truth once provided.*

## 2. Main Features

### Implemented
- Security & environment configuration foundation (`.gitignore`, `.env.example` templates, [docs/SECURITY.md](docs/SECURITY.md)).
- Permanent documentation & knowledge-management system ([PROJECT_CONTEXT.md](PROJECT_CONTEXT.md), `docs/`).

### Planned (Pending Problem Statement & Implementation)
- Live ball-by-ball cricket scoring and scorecard updates over WebSockets.
- JWT authentication and server-side role-based access control (RBAC).
- Fan predictions with locking, atomic settlement, and duplicate prevention.
- Moderated, rate-limited real-time fan chat.
- Grounded AI match commentary/insights via Google Gemini API.

## 3. Technology Stack

> *Note: Application dependencies are not installed yet; the stack below reflects the planned architecture.*

| Layer | Planned Technology | Why Selected |
| --- | --- | --- |
| **Frontend** | React (Vite) | Fast component-based UI for live scorecards, chat, and predictions. |
| **Backend** | Node.js + Express | High-concurrency I/O for REST APIs and WebSocket coordination. |
| **Real-Time** | WebSockets | Low-latency bidirectional push for live balls and fan chat. |
| **Database** | PostgreSQL + Prisma ORM | ACID transactions, relational integrity, and type-safe queries. |
| **Auth & Security** | JWT + `bcrypt` + Helmet + Rate Limiting | Stateless auth, secure password hashing, and API hardening. |
| **AI** | Google Gemini API (`GEMINI_API_KEY`) | Server-side match insights grounded in trusted DB statistics. |
| **Caching / Scale** | Redis (`REDIS_URL`, optional) | Distributed rate limiting and WebSocket Pub/Sub when scaling. |

## 4. High-Level Architecture (Planned)

```mermaid
flowchart LR
    Client["React Client (HTTPS / WSS)"]
    API["Express REST API"]
    WS["WebSocket Server"]
    DB["PostgreSQL (Prisma)"]
    AI["Gemini AI Service"]
    Redis["Redis (Optional)"]

    Client -->|REST| API
    Client <-->|Live Events| WS
    API --> DB
    WS --> DB
    API --> AI
    AI -->|Read Match Stats| DB
    API -.-> Redis
    WS -.-> Redis
```

## 5. Folder Structure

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

*(Note: `backend/` and `frontend/` currently hold `.env.example` templates; application source folders will be scaffolded in subsequent phases.)*

## 6. How Frontend, Backend, and Database Communicate (Planned)

1. **Frontend → Backend REST**: Authenticated requests (`Authorization: Bearer <JWT>`) over HTTPS for auth, match lists, predictions, and AI insights.
2. **Frontend ↔ Backend WebSocket**: Persistent WSS connection for live ball-by-ball updates and moderated chat.
3. **Backend → PostgreSQL**: Prisma ORM executes parameterized queries and atomic `$transaction` blocks. Frontend never accesses the database directly.

## 7. Installation & Setup Instructions

*(Application packages are not scaffolded yet. Environment setup is ready below.)*

1. Copy `backend/.env.example` to `backend/.env` and populate real local values.
2. Copy `frontend/.env.example` to `frontend/.env` and verify local API/WS URLs.
3. Never commit `.env` files or real secrets.

## 8. Environment Variables

The backend validates all required environment variables at startup and fails fast with a clear error if any required variable is missing.

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `development` | Runtime mode (`development`, `test`, or `production`). |
| `PORT` | Yes | `4000` | HTTP & WebSocket server port. |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Explicit allowed origin for CORS and WebSocket origin checks. |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string for Prisma. |
| `JWT_SECRET` | Yes | — | Strong random secret for signing/verifying JWTs (32+ chars). |
| `GEMINI_API_KEY` | Conditional | — | Google Gemini API key (server-side only; never expose to React). |
| `REDIS_URL` | Optional | — | Redis URL for caching, rate limiting, or Pub/Sub. |

### Frontend (`frontend/.env`)

> **Warning:** Never put backend secrets in `frontend/.env`. All `VITE_*` variables are bundled into public client JavaScript.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:4000/api` | Backend REST API base URL. |
| `VITE_WS_URL` | Yes | `ws://localhost:4000` | Backend WebSocket URL. |

## 9. Commands to Run the Application

- *Pending application scaffolding.*

## 10. Overview of Subsystems

- **API Endpoints**: See [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) *(not yet implemented)*.
- **WebSocket Flows**: See [docs/WEBSOCKET_FLOW.md](docs/WEBSOCKET_FLOW.md) *(not yet implemented)*.
- **Database Design**: See [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) *(not yet implemented)*.
- **AI Integration**: See [docs/AI_INTEGRATION.md](docs/AI_INTEGRATION.md) *(not yet implemented)*.
- **Security Policy**: See [docs/SECURITY.md](docs/SECURITY.md).
- **Testing**: See [docs/TESTING.md](docs/TESTING.md) *(no tests implemented yet)*.
- **Deployment**: See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) *(not yet configured)*.

## 11. Current Implementation Status

- **Completed**: Security & environment configuration foundation; permanent documentation system.
- **In Progress / Next**: Awaiting the original Krikbuzz Live problem statement before beginning Phase 1 application scaffolding.
