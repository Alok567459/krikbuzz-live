# Authentication & Authorization Flow — Krikbuzz Live

> **Status**: Implemented (Phase 2)
> **Last Updated**: 2026-12-22

---

## 1. Implemented Components

- **Prisma Model**: `User` and `Role` (`fan`, `admin`) in `backend/prisma/schema.prisma` (mapped to `users`).
- **Validation**: `signupSchema` and `loginSchema` in `backend/src/validators/auth.validator.js` (email normalization, strong password rules, 72-char bcrypt ceiling).
- **Service**: `backend/src/services/auth.service.js` (`signupUser`, `loginUser`, `sanitizeUser`, `signToken`, `normalizeEmail`).
- **Controller & Routes**: `backend/src/controllers/auth.controller.js` and `backend/src/routes/auth.routes.js`.
- **Middleware**:
  - `authenticate({ jwtSecret })` and `requireRole(...allowedRoles)` in `backend/src/middleware/auth.js`.
  - `createAuthRateLimiter()` in `backend/src/middleware/rateLimit.js` (10 req / 15 min per IP by default).
- **Admin Provisioning**: `backend/prisma/seed.js` reads `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from environment variables (never hardcoded).

---

## 2. Endpoints

| Method | Path | Auth | Request Body | Success Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public (rate-limited) | `{ name, email, password }` | `201` `{ token, user }` (`role` always `"fan"`) |
| `POST` | `/api/auth/login` | Public (rate-limited) | `{ email, password }` | `200` `{ token, user }` |
| `GET` | `/api/admin/status` | `Bearer JWT` + `role === 'admin'` | — | `200` `{ status: "ok", role: "admin" }` |

`user` object always excludes `passwordHash` (`id`, `name`, `email`, `role`, `createdAt`, `updatedAt`).

---

## 3. Request & Data Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Auth Route + Rate Limit + Zod
    participant S as Auth Service
    participant DB as PostgreSQL (Prisma)

    C->>R: POST /api/auth/signup { name, email, password }
    R->>R: Normalize email & validate password strength
    R->>S: signupUser() (ignores any client role)
    S->>DB: user.findUnique({ email })
    DB-->>S: null
    S->>S: bcrypt.hash(password, 12)
    S->>DB: user.create({ role: "fan", passwordHash })
    DB-->>S: Created user
    S->>S: jwt.sign({ sub: user.id, role: "fan" }, HS256)
    S-->>C: 201 { token, user (without passwordHash) }
```

### Protected Admin Request Flow
1. Client sends `Authorization: Bearer <token>`.
2. `authenticate()` verifies HS256 signature and `exp` using `JWT_SECRET`. Missing/invalid/expired tokens return `401`.
3. `authenticate()` populates `req.user = { id: payload.sub, role: payload.role }`. Client headers or body roles are ignored.
4. `requireRole('admin')` rejects non-admin users with `403`.

---

## 4. Database Migration Status

- Initial migration `backend/prisma/migrations/20261222000000_init_auth/migration.sql` has been applied to PostgreSQL (`krikbuzz`) via `npx prisma migrate deploy`.
- Because the configured PostgreSQL user is least-privilege (without `CREATEDB`), migrations are generated with `prisma migrate diff` and applied with `prisma migrate deploy` (avoiding shadow database creation).
