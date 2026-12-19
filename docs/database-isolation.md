# Database Isolation & Verification

## Dedicated Database Target

- **Database**: `plcreations_smartqr`
- **Application Role**: `smartqr_app`
- **ORM**: Prisma ORM (PostgreSQL)

## Forbidden Databases

Never connect to, inspect, migrate, modify, or drop any other database on the local PostgreSQL instance, including:

- `plcreations_hrms`
- `lakshmi_billing_dev`
- `ignite_academy`

## Security Rules

1. Never use PostgreSQL superuser credentials (`postgres`) for application runtime or migrations.
2. Store credentials strictly in `backend/.env` (excluded by `.gitignore`).
3. Never print, log, or commit database passwords.
4. Never overwrite an existing `backend/.env` file.
5. Before running any Prisma migration, verify active database identity and role:

```powershell
cd backend
npm run db:verify
```

The verification script confirms:
- `current_database() === 'plcreations_smartqr'`
- `current_user === 'smartqr_app'`
- `USAGE` and `CREATE` permissions on schema `public` (via non-destructive `has_schema_privilege` checks)
- Active Prisma Client query connectivity
