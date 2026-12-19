# PL Creations Smart QR Platform

Monorepo foundation for the PL Creations Smart QR Platform.

## Project Structure

```text
pl-creation-smartqr/
├── frontend/          # Next.js, React, TypeScript, Tailwind CSS, shadcn/ui
├── backend/           # NestJS, TypeScript, Prisma ORM, PostgreSQL
├── reference folder/  # Locked visual design baselines (do not modify)
│   ├── refer1.jpg     # Super Admin & Member dashboards reference
│   └── refer2.jpg     # Login page reference
├── docs/              # Architecture and database isolation documentation
├── .gitignore
└── README.md
```

## Documentation

- [Architecture Overview](docs/architecture.md)
- [Database Isolation & Verification](docs/database-isolation.md)

## Quick Start

### Backend

```powershell
cd backend
npm install
npx prisma generate
npm run db:verify
npm run start:dev
```

Default backend URL: `http://localhost:4000`
Health endpoints: `GET /api/health` and `GET /api/health/db`

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Default frontend URL: `http://localhost:3000`
Health endpoint: `GET /api/health`
