# Database Design — Krikbuzz Live

> **Status**: Documentation Template (No database schema implemented yet)
> **Last Updated**: 2026-12-21

---

## 1. Implemented Schema

- No Prisma schema or database migrations exist yet.

---

## 2. Planned Database Architecture

- **Database Engine**: PostgreSQL
- **ORM**: Prisma ORM
- **Core Design Principles**:
  - Environment-based credentials (`DATABASE_URL`), with restricted least-privilege roles in production.
  - Foreign keys and `NOT NULL` constraints for referential integrity.
  - Unique constraints and sequence numbers to prevent duplicate ball scoring and duplicate predictions.
  - Atomic Prisma transactions (`$transaction`) for multi-step scoring updates and prediction settlement.
  - Zero direct database access from the frontend.

---

## 3. Planned Entities (Pending Problem Statement Confirmation)

*To be finalized after reviewing the original Krikbuzz Live problem statement:*
- `User` (authentication, role-based access control)
- `Match` (match metadata, status, teams, innings)
- `Ball` / `Delivery` (ball-by-ball events, sequence numbers, runs, wickets, extras)
- `Prediction` (user predictions, lock state, settlement status)
- `ChatMessage` (moderated match chat messages)

---

## 4. Pending Decisions

- Exact Prisma model names, column types, indexes, and unique composite keys based on the problem statement.
- Migration and seed strategy for local development and evaluation.
