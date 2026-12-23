# API Documentation — Krikbuzz Live

> **Status**: Updated for Phase 3 (Health, Auth/RBAC, Matches & Balls)
> **Last Updated**: 2026-12-22

---

## 1. Implemented Endpoints

### Health
- **`GET /api/health`** (Public)
  - Response `200 OK`: `{ "status": "ok" }`

### Authentication & RBAC
- **`POST /api/auth/signup`** (Public, rate-limited)
  - Request: `{ "name": string, "email": string, "password": string }`
  - Response `201 Created`: `{ "token": string, "user": { id, name, email, role: "fan", createdAt, updatedAt } }`
- **`POST /api/auth/login`** (Public, rate-limited)
  - Request: `{ "email": string, "password": string }`
  - Response `200 OK`: `{ "token": string, "user": { ... } }`
- **`GET /api/admin/status`** (`Bearer JWT` + `admin` role)
  - Response `200 OK`: `{ "status": "ok", "role": "admin" }`

### Matches & Ball-by-Ball Scoring
- **`GET /api/matches`** (Public)
  - Response `200 OK`: `{ "matches": [ ... ] }` (each match includes `innings` ordered by `inningsNumber` ascending).
- **`GET /api/matches/:id/balls?since=<seq>`** (Public)
  - Query: `since` (optional non-negative integer, defaults to `0`).
  - Response `200 OK`: `{ "balls": [ ... ] }` — every ball for `:id` with `sequenceNumber > since`, ordered ascending.
  - Errors: `404 Not Found` if match `:id` does not exist; `400 Validation Error` if `since` is invalid.
- **`POST /api/matches/:id/simulate`** (`Bearer JWT` + `admin` role)
  - Optional body: `{ runsScored?, extraRuns?, extraType?, isWicket?, wicketType?, commentary? }`
  - Response `201 Created`: `{ "ball": { ... }, "innings": { ... }, "match": { ... } }`
  - Errors: `401` (missing/invalid JWT), `403` (`fan` role), `404` (match not found), `409` (non-demo match already completed).

### Predictions & Leaderboard
- **`POST /api/matches/:id/predictions`** (`Bearer JWT` required)
  - Request: `{ "innings": 1 | 2, "over": number, "bucket": "0-5" | "6-10" | "11+" }`
  - Response `201 Created`: `{ "prediction": { id, userId, matchId, innings, over, bucket, status, pointsAwarded, isLocked, createdAt } }`
  - Errors: `401` (unauthenticated), `404` (match not found), `409` (duplicate prediction or over already started/completed).
- **`GET /api/matches/:id/predictions/me`** (`Bearer JWT` required)
  - Response `200 OK`: `{ "predictions": [ ... ] }`
- **`GET /api/matches/:id/leaderboard`** (Public)
  - Response `200 OK`: `{ "leaderboard": [ { rank, userId, name, totalPoints, predictionsCount, exactHits } ] }` (never exposes email or `passwordHash`).

### Fan Chat & AI Moderation
- **`POST /api/matches/:id/chat`** (`Bearer JWT` required)
  - Request: `{ "text": "What a six!" }` (1–500 chars)
  - Response `201 Created`: `{ "message": { id, matchId, userId, userName, text, createdAt } }`
  - Errors: `400` (invalid/empty/oversized), `401` (unauthenticated), `404` (match not found), `422` (rejected by moderation), `429` (rate limit: max 5 messages per 10 seconds per user).
- **`GET /api/matches/:id/chat?limit=50`** (Public)
  - Response `200 OK`: `{ "messages": [ ... ] }` (chronological ascending order).

### Grounded AI — Ask the Match
- **`POST /api/matches/:id/ask`** (Public)
  - Request: `{ "question": "What is the current score?" }` (1–300 chars)
  - Response `200 OK`: `{ "answer": "..." }`
  - Errors: `400` (empty/invalid question), `404` (match not found).

---

## 2. Planned Endpoints (Upcoming Phases)

- Optional Redis horizontal scaling (Pub/Sub & distributed rate limiting)
