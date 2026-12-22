# Requirements Checklist — Krikbuzz Live

> **Last Updated**: 2026-12-22 (Phase 1 Completed)
> **Note**: Exact M1–M7, G1–G2, and bonus items from the original problem statement will be mapped here once provided.

---

## Phase 0 — Documentation & Security Foundation
- [x] `.gitignore` excluding `.env*`, `node_modules/`, build outputs, and logs
- [x] `backend/.env.example` and `frontend/.env.example` with placeholders only
- [x] `docs/SECURITY.md` security architecture and phase audit log
- [x] Permanent documentation system (`README.md`, `PROJECT_CONTEXT.md`, `docs/*`)

## Phase 1 — Project Initialization & Foundation
- [x] Node.js + Express backend with ES modules (`"type": "module"`)
- [x] PostgreSQL + Prisma configuration (`backend/prisma/schema.prisma`, `backend/src/db/prisma.js`)
- [x] Startup environment validation (`backend/src/config/env.js`)
- [x] `GET /api/health` returning exact `{ "status": "ok" }`
- [x] Centralized error handling (`backend/src/middleware/errorHandler.js`)
- [x] Request validation infrastructure with Zod (`backend/src/middleware/validate.js`)
- [x] CORS configured via `FRONTEND_URL`
- [x] Security middleware (`helmet`, `express-rate-limit`, JSON/URL-encoded body size limits)
- [x] React + Vite + Tailwind CSS frontend (`frontend/`)
- [x] Responsive layout, header, navigation, match centre, scoreboard placeholder, reusable UI components
- [x] Loading, empty, and error states
- [x] Health endpoint test (`backend/tests/health.test.js`) and frontend production build verification

## Phase 2 — Authentication & Role-Based Authorization
- [x] Prisma `User` model (`id`, `name`, `email` unique, `passwordHash`, `role`, `createdAt`, `updatedAt`) and `Role` enum (`fan`, `admin`)
- [x] `POST /api/auth/signup` with bcrypt hashing, email normalization, default `fan` role, returning `{ token, user }`
- [x] `POST /api/auth/login` with generic 401 errors and timing-safe dummy compare
- [x] Signed JWT tokens (`HS256`) with configurable `JWT_EXPIRES_IN`
- [x] `authenticate()` and `requireRole()` RBAC middleware
- [x] Protected admin endpoint (`GET /api/admin/status`)
- [x] Brute-force rate limiter on auth endpoints (`createAuthRateLimiter`)
- [x] Secure env-based admin seed script (`backend/prisma/seed.js`)
- [x] Never return `passwordHash` in API responses
- [x] Comprehensive tests (`backend/tests/auth.test.js`, 11/11 passed)
- [x] Prisma migration (`20261222000000_init_auth`) applied to PostgreSQL (`krikbuzz`) via `prisma migrate deploy`

## Upcoming Phases (Not Yet Implemented)
- [ ] Phase 3: Cricket match & ball-by-ball scoring + simulator
- [ ] Phase 4: Native WebSocket (`ws`) broadcasting & reconnection replay
- [ ] Phase 5: Fan predictions & moderated chat
- [ ] Phase 6: Grounded Gemini AI integration
