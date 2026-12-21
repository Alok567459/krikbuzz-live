# Architecture — Krikbuzz Live

> **Status**: Documentation Template (No application features implemented yet)
> **Last Updated**: 2026-12-21

This document explains the technical architecture of **Krikbuzz Live** and clearly separates **Implemented Architecture**, **Planned Architecture**, and **Pending Decisions**.

---

## 1. Implemented Architecture

- **Environment & Security Foundation**:
  - `.gitignore` configured to prevent committing `.env` files, `node_modules`, build artifacts, and logs.
  - `backend/.env.example` and `frontend/.env.example` templates created.
  - `docs/SECURITY.md` and permanent documentation system established.
- **Application Code**: Not yet implemented.

---

## 2. Planned Architecture

### High-Level System Overview

```mermaid
flowchart LR
    Client["React Client (HTTPS / WSS)"]
    API["Backend REST API (Express)"]
    WS["WebSocket Server"]
    Auth["JWT & RBAC Middleware"]
    AI["Gemini AI Service"]
    DB["PostgreSQL (via Prisma)"]
    Cache["Redis (Optional Pub/Sub & Rate Limit)"]

    Client -->|REST Requests| API
    Client <-->|Live Scoring & Chat| WS
    API --> Auth
    WS --> Auth
    API --> DB
    WS --> DB
    API --> AI
    AI -->|Trusted Match Stats| DB
    API -.-> Cache
    WS -.-> Cache
```

### Feature Documentation Template (To Be Populated Per Phase)

For every major feature implemented in future phases, this file will document:
1. **Problem Solved**: What requirement or bottleneck the feature addresses.
2. **Approach Selection**: Why this design was chosen over alternatives.
3. **Internal Working**: Step-by-step internal mechanics.
4. **Responsible Files**: Exact file paths and module responsibilities.
5. **Data Flow**: How data moves between client, API/WS, services, and database (with Mermaid diagrams).
6. **APIs, Services & Tables**: Involved endpoints, internal services, and Prisma models.
7. **Technical Decisions & Alternatives**: Trade-offs considered.
8. **Error Handling & Edge Cases**: Failure modes, validation, and recovery.
9. **Performance & Scalability**: Concurrency, indexing, caching, and bottlenecks.

---

## 3. Pending Decisions

- Final directory naming (`frontend/` & `backend/` vs `client/` & `server/`).
- Exact WebSocket library choice (`ws` vs `socket.io`) pending problem statement requirements.
- Whether Redis is required in the initial milestone or added for horizontal scaling.
- Exact cricket scoring, prediction locking, and AI commentary triggers from the original problem statement.
