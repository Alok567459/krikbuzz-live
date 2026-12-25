# Deployment Guide — Krikbuzz Live

> **Last Updated**: 2026-12-24 (Phase 10)

---

## 1. Deployment Architecture

Krikbuzz Live requires **persistent Node.js process** and **WebSocket (`wss://`)** support for the backend and live ball simulator. Do **not** deploy the backend to static-only or stateless serverless functions.

- **Backend**: Persistent Node.js Web Service (e.g., Render Web Service, Railway, Fly.io, or Docker)
- **Database**: Managed PostgreSQL (Render PostgreSQL, Neon, Supabase, or Railway Postgres)
- **Frontend**: React Static Site / CDN (Render Static Site or Vercel, using `frontend/vercel.json` / `render.yaml` SPA rewrites)

Deployment manifests included in this repository:
- [render.yaml](../render.yaml) — Full Render Blueprint (PostgreSQL + persistent Node.js backend + React static site)
- [backend/Dockerfile](../backend/Dockerfile) — Containerized backend running `prisma migrate deploy && npm start`
- [frontend/vercel.json](../frontend/vercel.json) — SPA route rewrite for Vercel

---

## 2. Production Environment Variables

### Backend
Set these in your hosting provider's secret manager (never commit `.env`):
- `NODE_ENV=production`
- `PORT=4000` (or platform-assigned port)
- `TRUST_PROXY=true` (required behind Render/Railway/Nginx proxies for accurate rate-limit IPs)
- `RUN_SIMULATOR=true` (set `false` on secondary replicas if running multiple instances)
- `SIMULATOR_INTERVAL_MS=3000`
- `FRONTEND_URL=https://<your-frontend-domain>` (exact HTTPS origin for CORS & WebSocket checks)
- `DATABASE_URL=postgresql://<restricted_user>:<password>@<host>:5432/<db>?sslmode=require`
- `JWT_SECRET=<64-char-random-secret>` (`openssl rand -base64 48`)
- `JWT_EXPIRES_IN=24h`
- `WS_REQUIRE_AUTH=false` (or `true` if requiring JWT for all WS connections)
- `WS_HEARTBEAT_INTERVAL_MS=30000`
- `WS_MAX_CONNECTIONS=500`
- `GEMINI_API_KEY=<your-server-side-gemini-key>`

### Frontend
- `VITE_API_URL=https://<your-backend-domain>/api`
- `VITE_WS_URL=wss://<your-backend-domain>`

---

## 3. Step-by-Step Deployment (Render Blueprint)

1. Push the repository to GitHub (verify `git status` shows no `.env` files).
2. In Render, choose **New → Blueprint** and select your repository (`render.yaml`).
3. Set the prompted `FRONTEND_URL`, `GEMINI_API_KEY`, `VITE_API_URL`, and `VITE_WS_URL` values.
4. Render automatically provisions `krikbuzz-db`, runs `npx prisma generate && npx prisma migrate deploy`, starts `npm start`, and builds `frontend/dist`.
5. Optionally seed an admin account once via Render Shell:
   ```bash
   ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD=<strong-12+-char-password> npm run prisma:seed
   ```

---

## 4. Production Verification Checklist

After deploying, verify on the live URLs:
1. `GET https://<backend>/api/health` returns `200` `{ "status": "ok" }`.
2. Signup (`POST /api/auth/signup`) and Login (`POST /api/auth/login`) work in the UI.
3. Demo match loads (`GET /api/matches`) and live ball updates stream over `wss://<backend>/ws?matchId=demo&since=0`.
4. Disconnect/reconnect replays missed balls seamlessly.
5. Predictions submit, lock on over start, and update the leaderboard on over completion.
6. Fan chat enforces 5 msgs/10s rate limit and AI moderation (`422`).
7. Ask the Match (`POST /api/matches/:id/ask`) returns grounded answers.
