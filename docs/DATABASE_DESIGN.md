# Database Design — Krikbuzz Live

> **Status**: Implemented (Phase 3)
> **Last Updated**: 2026-12-22

---

## 1. Implemented Schema (`backend/prisma/schema.prisma`)

- **Engine**: PostgreSQL (`krikbuzz`) via Prisma ORM (`v6.19.3`).
- **Applied Migrations**:
  - `20261222000000_init_auth` (`users`, `Role`)
  - `20261222150000_cricket_models` (`matches`, `innings`, `balls`, `predictions`, `chat_messages`, `MatchStatus`, `ExtraType`, `PredictionStatus`)
  - `20261223143000_demo_prediction_cycle` (`Match.cycle`, `Match.currentCycleStartSeq`, `Prediction.cycle`)

### Entity-Relationship Overview

```mermaid
erDiagram
    User ||--o{ Prediction : places
    User ||--o{ ChatMessage : sends
    Match ||--o{ Innings : has
    Match ||--o{ Ball : records
    Match ||--o{ Prediction : receives
    Match ||--o{ ChatMessage : hosts
```

### Models & Constraints

| Model (`@@map`) | Key Fields | Constraints & Indexes |
| --- | --- | --- |
| `User` (`users`) | `id`, `name`, `email`, `passwordHash`, `role` (`fan` \| `admin`) | `@unique email` |
| `Match` (`matches`) | `id`, `title`, `teamA`, `teamB`, `format`, `oversLimit`, `status`, `currentInnings`, `targetRuns`, `isDemo` | `@@index([status])` |
| `Innings` (`innings`) | `id`, `matchId`, `inningsNumber`, `battingTeam`, `bowlingTeam`, `totalRuns`, `totalWickets`, `legalBalls`, `extras`, `overs`, `runRate`, `isCompleted` | `@@unique([matchId, inningsNumber])`, `@@index([matchId])` |
| `Ball` (`balls`) | `id`, `matchId`, `inningsNumber`, `sequenceNumber`, `overNumber`, `ballNumber`, `runsScored`, `extraRuns`, `extraType`, `isWicket`, `wicketType`, `isLegalDelivery`, `commentary`, `createdAt` | `@@unique([matchId, sequenceNumber])`, `@@index([matchId, sequenceNumber])`, `@@index([matchId, inningsNumber])` |
| `Prediction` (`predictions`) | `id`, `userId`, `matchId`, `inningsNumber`, `overNumber`, `predictionType`, `predictedValue`, `status`, `pointsAwarded`, `isLocked` | `@@unique([userId, matchId, inningsNumber, overNumber, predictionType])`, `@@index([matchId, status])` |
| `ChatMessage` (`chat_messages`) | `id`, `userId`, `matchId`, `message`, `isFlagged`, `createdAt` | `@@index([matchId, createdAt])` |

---

## 2. Concurrency & Integrity Guarantees

- `@@unique([matchId, sequenceNumber])` on `Ball` guarantees duplicate sequence numbers can never be persisted for a match.
- `recordNextBall()` runs inside `prisma.$transaction(...)` so reading the latest `sequenceNumber`, creating the `Ball`, updating `Innings` totals, and handling innings transitions are atomic.
- `@@unique([userId, matchId, inningsNumber, overNumber, predictionType])` prevents duplicate fan predictions (to be used in the Predictions phase).
