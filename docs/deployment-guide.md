# Production Deployment & Launch Guide — PL Creations Smart QR Platform

## 1. Recommended Production Architecture

- **Frontend:** Next.js 15 (`frontend/`) deployed to Vercel or a Node.js host (`npm run build && npm run start`).
- **Backend API:** NestJS 11 (`backend/`) deployed to Render / Railway / Fly.io / VPS (`npm run build && npm run start:prod`).
- **Database:** Managed PostgreSQL (dedicated `plcreations_smartqr` database with least-privilege `smartqr_app` role; never exposed directly to the public internet; `sslmode=require`).
- **Object Storage (recommended upgrade):** S3 or Cloudflare R2 for uploaded payment proof images (currently validated base64 `png`/`jpeg`/`webp` `<= 512 KB` stored via `proofUrl`).
- **Email Provider (optional):** Resend, Amazon SES, or SMTP for registration, payment submitted, approval, and rejection emails.
- **DNS & SSL:** HTTPS enforced on both `https://<frontend-domain>` and `https://api.<frontend-domain>` with HTTP→HTTPS redirect.

## 2. Backend Deployment Checklist

1. Configure all keys from `backend/.env.production.example` in the host's secret manager (never commit `.env`).
2. Verify database identity and apply additive migrations **without** reset/drop/truncate:
   ```bash
   cd backend
   npm ci
   npm run db:verify
   npx prisma migrate deploy
   npm run prisma:generate
   npm run build
   ```
3. Seed the permanent Super Admin account once (remove `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` from runtime env afterward):
   ```bash
   npm run db:seed
   ```
4. Configure restart policy (`always` / `on-failure`) and health check path:
   - Liveness: `GET /api/health` (HTTP `200`)
   - Database readiness: `GET /api/health/db` (HTTP `200`, `status: "ok"`)

## 3. Frontend Deployment Checklist

1. Configure `NEXT_PUBLIC_API_BASE_URL=https://api.<your-domain>/api` and `NEXT_PUBLIC_APP_NAME`.
2. Build and deploy `frontend/` (`npm ci && npm run build`).
3. Verify `GET /api/health` returns HTTP `200`.
4. Confirm `FRONTEND_ORIGIN` on the backend matches the exact HTTPS frontend origin (no wildcard `*`), because permanent QR URLs (`/q/<code>`) are constructed from `FRONTEND_ORIGIN`.

## 4. Backup, Monitoring & Rollback

- **Automated DB backups:** Daily managed snapshots (minimum 7–14 days retention) plus pre-migration manual backup:
  ```bash
  pg_dump -h <HOST> -U smartqr_app -d plcreations_smartqr -Fc -f smartqr_$(date +%Y%m%d_%H%M).dump
  ```
- **Recovery:** Restore into a fresh verification DB first with `pg_restore`, confirm row counts, then promote.
- **Monitoring:** Poll `/api/health` and `/api/health/db` every 60s; alert on non-200 or `status !== "ok"`. Collect structured stdout/stderr logs in host log drain.
- **Rollback:** Redeploy the previous Git tag / build artifact. All Prisma migrations in `backend/prisma/migrations/` are strictly additive and safe for zero-data-loss rollbacks.
- **SSL / Domain renewal:** Enable managed auto-renewal (Let's Encrypt / Vercel / Cloudflare).

## 5. Required Pre-Launch Inputs from Project Owner

Before executing live cloud deployment, provide:
1. GitHub repository URL (if pushing remotely).
2. Hosting platform credentials/CLI access for frontend and backend.
3. Production PostgreSQL connection string (`plcreations_smartqr` / `smartqr_app`).
4. Selected production domain and DNS provider access.
5. Object storage credentials (S3/R2) if moving payment proof images out of PostgreSQL.
6. Email provider credentials (Resend/SES/SMTP) for automated notifications.
