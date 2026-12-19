# Production Readiness & Operational Runbook

## 1. Environment Variables Checklist

### Backend (`backend/.env` — never commit real values)
- `PORT=4000`
- `NODE_ENV=production`
- `FRONTEND_ORIGIN=https://<your-frontend-domain>` (exact origin, no wildcard)
- `DATABASE_URL=postgresql://smartqr_app:<STRONG_PASSWORD>@<HOST>:5432/plcreations_smartqr?schema=public`
- `EXPECTED_DB_NAME=plcreations_smartqr`
- `EXPECTED_DB_ROLE=smartqr_app`
- `JWT_SECRET=<MIN_48_BYTES_RANDOM_BASE64URL>` (required in production)
- `JWT_EXPIRES_IN=1d`
- Optional initial seed only: `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` (remove after running `npm run db:seed`)

### Frontend (`frontend/.env.local` / hosting env)
- `NEXT_PUBLIC_API_BASE_URL=https://<your-api-domain>/api`
- `NEXT_PUBLIC_APP_NAME="PL Creations Smart QR Platform"`

## 2. Database Backup & Recovery (Strictly `plcreations_smartqr`)

Never back up or restore other databases on the shared PostgreSQL server.

```powershell
# Backup (custom compressed format)
pg_dump -h localhost -p 5432 -U smartqr_app -d plcreations_smartqr -Fc -f "smartqr_backup_$(Get-Date -Format yyyyMMdd_HHmm).dump"

# Verify DB identity & schema before deploying migrations
cd backend
npm run db:verify
npx prisma migrate deploy
npm run prisma:generate
```

## 3. Security Controls Implemented

- **Password hashing:** `bcryptjs` (cost 12 on registration).
- **JWT auth & RBAC:** `JwtAuthGuard` verifies signature, loads live `user.isActive` and `user.accountStatus` on every request, rejects `SUSPENDED` and `DEACTIVATED` accounts immediately. `RolesGuard` enforces `SUPER_ADMIN` vs `MEMBER`.
- **HTTP security headers:** `helmet` (`crossOriginResourcePolicy: cross-origin`), `X-Powered-By` disabled.
- **Request limits:** `express.json` & `urlencoded` capped at `1mb`.
- **Rate limiting:** In-memory sliding window on `POST /api/auth/login` (`10` / `60s` per `ip:email` → `429`) and `POST /api/public/q/:code/feedback` (`5` / `60s` per `ip:code` → `429`) plus honeypot validation.
- **CSV export safety:** RFC-4180 escaping plus formula-injection neutralization (`'`).
- **Safe serialization:** Explicit Prisma `select` projections ensure `passwordHash` and private member fields are never returned on public/admin APIs.
- **Audit trail:** Administrative status, decision, QR toggle, and settings changes are recorded in `audit_logs` with recursive secret-key redaction.

## 4. Production Notes Before Prompt 7 Deployment

1. **Git initialization:** The project folder is not currently initialized as a Git repository. Initialize Git and verify `.gitignore` excludes `.env` / `.env.*` before the first commit.
2. **Multi-instance rate limiting:** If scaling the backend horizontally beyond 1 instance, replace the in-memory `LoginRateLimiter` and `FeedbackRateLimiter` maps with Redis.
3. **Auth token storage:** Current frontend stores JWT in `sessionStorage`. For stricter XSS resistance in production, consider migrating to `HttpOnly; Secure; SameSite=Lax` cookies with CSRF protection during deployment hardening.
4. **Permanent Super Admin account:** Seed one locally with `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` and `npm run db:seed`.
