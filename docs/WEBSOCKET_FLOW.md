# WebSocket Flow — Krikbuzz Live

> **Status**: Documentation Template (No WebSocket server implemented yet)
> **Last Updated**: 2026-12-21

---

## 1. Implemented WebSocket Flows

- None yet.

---

## 2. Planned WebSocket Architecture

- **Endpoint**: Configured via `VITE_WS_URL` (`ws://localhost:4000` in dev, `wss://` in prod).
- **Core Responsibilities**:
  - Real-time ball-by-ball score broadcasting.
  - Live fan chat broadcasting (after server-side moderation & rate limiting).
  - Sequence-numbered events and missed-event replay on reconnection (planned).
- **Security Controls**:
  - Validate connection parameters, `Origin` header (`CLIENT_URL`), and match IDs.
  - Authenticate connections via JWT where required; restrict protected events.
  - Validate incoming message schemas and enforce message-size and connection limits.
  - Implement heartbeat (`ping`/`pong`) and disconnected-client cleanup.
  - Never broadcast private user information.
  - Preserve the required ball message contract.

---

## 3. Pending Decisions

- Exact WebSocket event names and payload schemas (especially the required ball message contract) from the problem statement.
- Reconnection replay mechanism (sequence-number catch-up via WS or REST).
