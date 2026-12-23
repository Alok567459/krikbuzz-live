# WebSocket Flow — Krikbuzz Live

> **Status**: Implemented (Phase 4)
> **Last Updated**: 2026-12-23

---

## 1. Implemented WebSocket Endpoint & Contract

- **Endpoint**: `ws://<host>:<port>/ws?matchId=<id>&since=<seq>` (optional `&token=<jwt>` or `Authorization: Bearer <jwt>`).
- **Library**: Native `ws` (`WebSocketServer` in `noServer` mode attached to `http.Server` in `backend/src/websocket/matchSocket.js`).
- **Broadcast Message Contract**:
  ```json
  {
    "type": "ball",
    "seq": 105,
    "id": "...",
    "matchId": "demo",
    "inningsNumber": 1,
    "sequenceNumber": 105,
    "overNumber": 17,
    "ballNumber": 3,
    "runsScored": 4,
    "extraRuns": 0,
    "extraType": null,
    "isWicket": false,
    "wicketType": null,
    "isLegalDelivery": true,
    "commentary": "...",
    "createdAt": "...",
    "scoreboard": { "totalRuns": 142, "totalWickets": 3, "overs": "17.3", "runRate": 8.11, "extras": 6 },
    "match": { "id": "demo", "status": "live", "currentInnings": 1, "targetRuns": null }
  }
  ```

- **Chat Broadcast Message Contract** (preserves `{ "type": "ball", ... }` untouched):
  ```json
  {
    "type": "chat",
    "id": "...",
    "matchId": "demo",
    "userId": "...",
    "userName": "Alok",
    "text": "What a six!",
    "createdAt": "..."
  }
  ```
- **Authenticated WS Chat Send**: Clients connected with a valid JWT may also send `{ "type": "chat", "text": "..." }`, which passes through the same `chatService` rate limit (`5/10s`), AI moderation (`422`), PostgreSQL persistence, and room broadcast (returning `{ "type": "chat_error", "statusCode", "error" }` to the sender on rejection).
- **Async AI Commentary Event** (sent separately after `{ "type": "ball", ... }` so live scoring is never delayed):
  ```json
  {
    "type": "commentary",
    "ballId": "...",
    "matchId": "demo",
    "seq": 105,
    "commentary": "FOUR! Boundary hit through the covers."
  }
  ```

---

## 2. Race-Free Reconnection & Replay Flow

```mermaid
sequenceDiagram
    participant C as React Client (useMatchSocket)
    participant WS as Match WebSocket Server
    participant DB as PostgreSQL (Prisma)

    C->>WS: Upgrade /ws?matchId=demo&since=100
    WS->>WS: Validate origin, matchId, since, JWT, connection limit
    WS->>WS: Subscribe client to room (mode = "replaying", buffer = [])
    WS->>DB: SELECT balls WHERE sequenceNumber > 100 ORDER BY sequenceNumber ASC
    Note over WS: Live ball 104 committed & broadcast -> pushed into client.buffer
    DB-->>WS: Returns balls [101, 102, 103, 104]
    WS->>C: Send 101, 102, 103, 104 (lastSentSeq = 104)
    WS->>WS: Drain buffer (skip seq <= 104, send > 104), set mode = "live"
    WS->>C: Future live balls 105, 106... streamed directly
```

### Why This Prevents Duplicates & Gaps
1. **Subscribe first** before awaiting the database query so no live ball committed during replay is lost.
2. **Buffer live events** while `mode === 'replaying'`.
3. **Replay history** from PostgreSQL (`sequenceNumber > since`).
4. **Drain buffer atomically** in ascending `seq` order, skipping any `seq <= client.lastSentSeq`, then switch `mode = 'live'`.

---

## 3. Security & Lifecycle Controls

- **Origin Check**: Browser `Origin` header must match `FRONTEND_URL` (`403` otherwise).
- **JWT Verification**: Invalid or expired tokens are rejected on upgrade (`401`). `WS_REQUIRE_AUTH=true` enforces mandatory JWTs for all connections.
- **Input Validation**: `matchId` (1–100 chars, must exist in DB) and `since` (non-negative integer) validated before upgrade.
- **Limits & Heartbeat**: `maxPayload: 16KB`, `WS_MAX_CONNECTIONS` (default `500`), per-client incoming message rate limit (`20` msgs / `10s`), and `WS_HEARTBEAT_INTERVAL_MS` (`30000ms`) ping/pong cleanup.
