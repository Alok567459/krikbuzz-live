# Deployment Guide — Krikbuzz Live

> **Status**: Documentation Template (No deployment configuration implemented yet)
> **Last Updated**: 2026-12-21

---

## 1. Implemented Deployment Configuration

- None yet.

---

## 2. Planned Production Security & Deployment Checklist

- **Transport**: Enforce `HTTPS` for REST API and `WSS` for WebSockets.
- **Environment & Secrets**:
  - Use production-only secrets (`JWT_SECRET`, `DATABASE_URL`, `GEMINI_API_KEY`) managed via hosting environment variables/secrets manager—never committed to Git.
  - Set `NODE_ENV=production` to disable development stack traces.
  - Set `CLIENT_URL` to the exact production HTTPS origin for strict CORS and WebSocket origin verification.
- **Headers & Cookies**:
  - Enable `Helmet` security headers.
  - Set `HttpOnly`, `Secure`, and `SameSite` attributes if cookies are used.
- **Database**:
  - Use restricted, least-privilege PostgreSQL credentials and SSL connections.
  - Run Prisma migrations safely as part of the release pipeline.
- **Access Control**:
  - Verify admin/scorer endpoints are never exposed to unauthenticated or unauthorized users.

---

## 3. Pending Decisions

- Target hosting platform(s) for frontend, backend, PostgreSQL, and Redis.
