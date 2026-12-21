# Authentication & Authorization Flow — Krikbuzz Live

> **Status**: Documentation Template (No auth system implemented yet)
> **Last Updated**: 2026-12-21

---

## 1. Implemented Auth Components

- None yet.

---

## 2. Planned Authentication & RBAC Design

- **Password Security**:
  - Hash passwords with `bcrypt`.
  - Never store or log plaintext passwords.
  - Never return password hashes in API responses.
- **JWT Tokens**:
  - Signed with strong `JWT_SECRET` (validated at backend startup).
  - Verify signature and expiration (`exp`) on every protected request.
  - Derive user identity (`userId`, `role`) strictly from the verified JWT—never trust client-supplied user IDs.
- **Authorization (RBAC)**:
  - Authentication middleware (`401 Unauthorized` when missing/invalid).
  - Server-side role middleware (`403 Forbidden` when role is insufficient, e.g., admin/scorer endpoints).

---

## 3. Pending Decisions

- Exact user roles required by the problem statement (e.g., `USER`, `ADMIN`, `SCORER`).
- Token expiration duration and whether refresh tokens or cookies are needed.
