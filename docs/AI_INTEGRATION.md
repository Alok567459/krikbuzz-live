# AI Integration — Krikbuzz Live

> **Status**: Phase 6 Chat Moderation Implemented; AI Commentary & Insights Planned
> **Last Updated**: 2026-12-23

---

## 1. Implemented AI Components

### Fan Chat Moderation (`backend/src/services/moderation.service.js`)
- **Two-Stage Pipeline**:
  1. **Local Fast Filter** (`runLocalModeration`): Immediately rejects obvious slurs, threats, and profanity without making external AI calls.
  2. **Gemini Moderation** (`moderateChatMessage`): When `GEMINI_API_KEY` is configured on the backend, sends the untrusted user message wrapped in explicit `USER_MESSAGE_START` / `USER_MESSAGE_END` delimiters to Gemini (`gemini-2.0-flash`) with a `3000ms` `AbortController` timeout, expecting `{ "allowed": boolean, "reason": string }`.
- **Fail-Safe & Security**:
  - Never exposes `GEMINI_API_KEY` to the frontend or logs.
  - Validation (`1–500` chars) and rate limiting (`5` msgs / `10s`) execute *before* calling Gemini to avoid unnecessary AI calls.
  - If Gemini is unconfigured, times out, or errors, fails safely to the local filter so normal cricket chat is never disrupted.

---

## 2. Planned AI Features (Upcoming Phase)

- Grounded AI match commentary & Q&A using trusted PostgreSQL match statistics.
