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
- [x] Phase 2 security & code review completed (UTF-8 72-byte bcrypt check, JWT role allowlist, graceful Prisma disconnect, live DB smoke test)

## Phase 3 — Database Design, Cricket Engine & Ball Simulator
- [x] Prisma models (`Match`, `Innings`, `Ball`, `User`, `Prediction`, `ChatMessage`) with foreign keys, unique constraints, and indexes
- [x] PostgreSQL migration `20261222150000_cricket_models` applied via `prisma migrate deploy`
- [x] `Ball` unique constraint `(matchId, sequenceNumber)` and strictly increasing `sequenceNumber` across innings
- [x] Reusable cricket scoring engine (`backend/src/services/scoringEngine.js`) handling legal/illegal deliveries (`wide`, `no_ball`, `bye`, `leg_bye`), `"X.Y"` overs format, run rate, extras, fours, sixes, and wickets
- [x] Singleton demo simulator (`backend/src/simulator/demoSimulator.js`) auto-starting on backend boot (`SIMULATOR_INTERVAL_MS`, default 3000ms), running indefinitely with innings transitions
- [x] `GET /api/matches` and `GET /api/matches/:id/balls?since=<seq>` returning `{ "balls": [...] }` in ascending order
- [x] Admin-only `POST /api/matches/:id/simulate` (`authenticate` + `requireRole('admin')`)
- [x] Unit & integration tests (`scoringEngine.test.js` 6/6, `matches.test.js` 5/5 against live PostgreSQL)
- [x] Phase 3 review & hardening completed (`SELECT ... FOR UPDATE` row lock on `matches` in `recordNextBall`, live server + demo simulator smoke test verified)

## Phase 4 — Real-Time WebSocket System
- [x] Native `ws` WebSocket server at `/ws?matchId=<id>&since=<seq>` (`backend/src/websocket/matchSocket.js`)
- [x] Upgrade validation (Origin, `matchId`, `since`, JWT verification, `WS_MAX_CONNECTIONS`), message size/rate limits, and ping/pong heartbeat cleanup
- [x] DB commit before broadcast (`recordNextBall` `onBallCommitted` hook in `match.service.js`, `server.js`, `app.js`)
- [x] `{ "type": "ball", "seq": ..., ...ballData }` JSON broadcast contract without waiting for AI
- [x] Race-free subscribe-first -> buffer-live -> replay-history -> drain-buffer reconnection replay
- [x] Reusable React `useMatchSocket` hook (`frontend/src/hooks/useMatchSocket.js`) with sequence tracking, deduplication, auto-reconnect, and unmount cleanup
- [x] Live Scoreboard UI (`frontend/src/components/match/LiveScoreboard.jsx`) displaying runs, wickets, overs, run rate, extras, and recent deliveries
- [x] Automated WebSocket tests (`backend/tests/websocket.test.js`: validation/auth, single client, 50 simultaneous clients < 1s, reconnection replay, ball arriving during replay, cleanup)

## Phase 5 — Match Predictions & Leaderboard
- [x] `POST /api/matches/:id/predictions` (`{ innings, over, bucket }`) with JWT auth (`userId` from token, server-side timestamp)
- [x] Buckets `0-5`, `6-10`, `11+` and scoring (`10` exact, `3` adjacent, `0` non-adjacent)
- [x] Row-locked PostgreSQL transaction + DB unique constraint preventing duplicate and late predictions
- [x] Automatic over-start locking and over-completion scoring inside `recordNextBall()` (`status: 'pending'` guard prevents double scoring)
- [x] `GET /api/matches/:id/leaderboard` and `GET /api/matches/:id/predictions/me`
- [x] Frontend `AuthBar`, `PredictionsPanel` (bucket picker, lock countdown, history, points), and live `LeaderboardPanel`
- [x] Tests (`backend/tests/predictions.test.js` 4/4 passed: boundaries, concurrent duplicate submissions, locking, scoring, innings transitions, leaderboard)
- [x] Phase 5 review & demo-cycle fix completed (`20261223143000_demo_prediction_cycle` migration, `AuthBar` validation detail display, dev auth rate limit `100`)

## Phase 6 — Real-Time Fan Chat & AI Moderation
- [x] `POST /api/matches/:id/chat` (`{ text }`) with JWT auth & Zod validation (`1–500` chars)
- [x] `GET /api/matches/:id/chat?limit=50` returning recent chat history in chronological order
- [x] Atomic per-user rate limiter (`createUserChatRateLimiter`: max 5 messages per 10 seconds, works under concurrent requests)
- [x] Dedicated moderation service (`backend/src/services/moderation.service.js`): local fast filter + server-side Gemini moderation with 3s timeout, safe fallback, prompt-injection delimiters, and HTTP `422` rejection
- [x] WebSocket `{ type: "chat", ... }` broadcasting & authenticated WS chat send without breaking `{ type: "ball", ... }`
- [x] Frontend `ChatPanel` (`frontend/src/components/chat/ChatPanel.jsx`) with message list, input, sending indicator, moderation/rate-limit errors, connection badge, loading & empty states
- [x] Tests (`backend/tests/chat.test.js` 4/4 passed: unauthenticated/validation, persistence & WS broadcast, 422 moderation & safe fallback, 8-way concurrent 5/10s rate limit)

## Phase 7 — AI Commentary, Ask the Match & AI Guardrails
- [x] Dedicated backend AI service (`backend/src/services/ai.service.js`) keeping `GEMINI_API_KEY` strictly server-side
- [x] Async non-blocking AI ball commentary (`createAsyncBallCommentaryHandler`) grounded solely in stored `Ball` fields, persisted to `Ball.commentary`, and broadcast as `{ type: "commentary", ... }`
- [x] `POST /api/matches/:id/ask` (`{ question }` → `{ answer }`) grounded in trusted PostgreSQL `computeMatchFacts()` queries
- [x] Anti-hallucination & prompt-injection guardrails (refuses unavailable player/external data, blocks instruction overrides & SQL/secret probing, deterministic fallback on AI failure/timeout)
- [x] Frontend `AskMatchPanel` (input, suggested questions, answer display, loading, error, empty state) & AI commentary badge in commentary feed
- [x] Tests (`backend/tests/ai.test.js` 4/4 passed: normal commentary, provider failure fallback, non-blocking WS latency + separate commentary event, grounded Q&A, top-scorer/unavailable refusal, prompt injection, empty/404 validation)

## Phase 8 — Complete Frontend & Full-Stack Integration
- [x] Main Dashboard (`frontend/src/pages/DashboardPage.jsx`) with Krikbuzz Live branding, live scorecard, match status, recent ball, and AI commentary
- [x] Dedicated Match Centre (`frontend/src/pages/MatchCentrePage.jsx` at `/matches/:id`) with Overview, Scorecard Breakdown (`ScorecardBreakdown.jsx`), Predictions & Leaderboard, Fan Chat, and Ask AI tabs
- [x] Authentication & RBAC UI: `AuthContext.jsx`, `ProtectedRoute.jsx`, `LoginPage.jsx`, `SignupPage.jsx`, `ProfilePage.jsx`, `AdminPage.jsx`, logout, and role-aware navigation
- [x] Accessibility & responsiveness: mobile-first Tailwind layout, `<label htmlFor>`, `role="alert"`, `role="tablist"`, `aria-live="polite"`, keyboard focus rings, and SPA routing without reloads
- [x] 10-step end-to-end integration test (`backend/tests/e2eJourney.test.js`: signup → login → open match → live balls → disconnect/reconnect replay → prediction → leaderboard → chat → AI Q&A → logout)
- [x] Frontend production build (`cd frontend && npm run build`: 61 modules transformed)

## Phase 9 — Complete Testing, Security Audit & Performance Validation
- [x] API contract verification across all 10 required endpoints (`47/47` backend tests passing)
- [x] WebSocket latency validation on `/ws?matchId=demo&since=<seq>` for 1, 10, and 50 clients (measured max `33ms` / `8ms` / `9ms` < `1000ms`)
- [x] Security audit (CORS `403`, payload limit `413`, SQLi parameterization, prod error suppression, bundle secret scan `0` hits, `npm audit`)
- [x] Server restart persistence verified across two `server.js` processes (`phase9Audit.test.js`)
- [x] Unused frontend components removed (`AuthBar.jsx`, `ScoreboardPlaceholder.jsx`) and `docs/FINAL_TEST_REPORT.md` created

## Phase 11 — Scaling & Bonus Features (G1, G2, Bonus A–C)
- [x] **G1 — Redis Pub/Sub Scaling** (`backend/src/pubsub/redisPubSub.js` + `ioredis`): cross-instance Pub/Sub for `ball`, `commentary`, `chat`, and `innings_summary`, deduplication, sequence ordering, disconnect fallback & reconnect, tested across 2 backend instances (`tests/phase11ScalingAndBonus.test.js`)
- [x] **G2 — AI Innings Summary** (`Innings.summary` migration `20261227000000_innings_summary`, `generateInningsSummary`, `createAsyncInningsSummaryHandler`, `ScorecardBreakdown.jsx`): grounded summary with exactly 3 highlights stored in PostgreSQL and broadcast live
- [x] **Bonus A — Wicket Notifications** (`frontend/src/utils/notifications.js`, `LiveScoreboard.jsx`, `useMatchSocket.js`): browser `Notification.requestPermission()` toggle + live wicket push alerts
- [x] **Bonus B — PWA & Offline Scorecard** (`manifest.webmanifest`, `sw.js`, `App.jsx`, `LiveScoreboard.jsx`): app shell caching, `localStorage` last-synced scorecard, explicit stale offline banner, and auto-resync on `online`
- [x] **Bonus C — Voice Ask the Match** (`AskMatchPanel.jsx`): browser `SpeechRecognition` voice input + optional `speechSynthesis` spoken answer, preserving all backend grounding & guardrails
- [x] Production environment flags (`RUN_SIMULATOR`, `TRUST_PROXY`, `prisma:deploy` script)
- [x] Deployment manifests (`render.yaml`, `backend/Dockerfile`, `frontend/vercel.json`)
- [x] `docs/WALKTHROUGH.md` covering architecture, auth/RBAC, simulator, WS fan-out, replay, predictions, AI grounding/moderation, and scaling limitations
- [x] Updated `README.md` and `docs/DEPLOYMENT.md`
- [x] Final validation (`47/47` backend tests passing, `vite build` passing, zero secrets in repo/bundle)
- [ ] Live public deployment (to be executed by user with hosting provider credentials via `render.yaml` / Vercel)
