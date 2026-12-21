# API Documentation — Krikbuzz Live

> **Status**: Documentation Template (No API endpoints implemented yet)
> **Last Updated**: 2026-12-21

---

## 1. Implemented Endpoints

- None yet.

---

## 2. Planned API Conventions

- **Base URL**: Configured via `VITE_API_URL` (e.g., `http://localhost:4000/api` in development).
- **Content Type**: `application/json` with enforced request body size limits.
- **Authentication**: `Authorization: Bearer <JWT>` for protected endpoints.
- **Security Controls**:
  - Strict input validation and sanitization.
  - Mass assignment prevention (explicit field allowlists).
  - Rate limiting on global, auth, chat, and AI endpoints.
  - Consistent HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `429`, `500`).
  - No internal stack traces exposed in `production`.

---

## 3. Planned Endpoint Groups (Pending Problem Statement)

- **Health**: Server & dependency health check.
- **Auth**: Register, login, current user profile.
- **Matches**: List matches, match details, live scorecard.
- **Scoring (Protected / Admin or Scorer)**: Record ball events, update match state.
- **Predictions**: Submit predictions, view user/match predictions.
- **Chat & AI**: Moderated chat history, AI match insights/commentary.

---

## 4. Pending Decisions

- Exact route paths, request/response payloads, and status codes from the original Krikbuzz Live problem statement.
