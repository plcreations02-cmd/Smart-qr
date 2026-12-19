# Architecture Overview — PL Creations Smart QR Platform

## Directory Boundaries

- `frontend/`: Exclusive home for Next.js (App Router), React, TypeScript UI, Tailwind CSS, shadcn/ui components, frontend assets, and `frontend/.env.local`.
- `backend/`: Exclusive home for NestJS modules, TypeScript services, Prisma schema/migrations, verification scripts, and `backend/.env`.
- `reference folder/`: Immutable visual baselines (`refer1.jpg` for Super Admin & Member dashboards; `refer2.jpg` for the Login page).
- `docs/`: Technical documentation and operational standards.

## Backend Modular Architecture

```text
backend/src/
├── common/         # Shared DTOs, filters, and utilities
├── config/         # Typed environment configuration validation
├── health/         # Liveness (/api/health) and DB identity/permission check (/api/health/db)
├── prisma/         # PrismaService lifecycle management
├── app.module.ts
└── main.ts
```

## Frontend Foundation Architecture

```text
frontend/src/
├── app/
│   ├── api/health/ # Frontend liveness endpoint
│   ├── globals.css # Brand tokens & Tailwind CSS theme
│   ├── layout.tsx
│   └── page.tsx    # Foundation status shell (no business logic in Prompt 1)
├── components/ui/  # shadcn/ui primitives
└── lib/            # Shared utilities (cn, env config)
```

## Locked UI Design Tokens (Baselines: `refer1.jpg`, `refer2.jpg`)

- Primary Accent Orange: `#F97316` / `#EA580C` (buttons, active sidebar pills, badges, PL Creations emblem)
- Warm Surface Gradient: `#FFF7ED` to `#FFFFFF` with soft peach corner accents (`#FDBA74` / `#FED7AA`)
- Ink Hierarchy: `#111827` (primary headings), `#4B5563` (secondary body), `#9CA3AF` (muted metadata)
- Card Surfaces: White (`#FFFFFF`) with subtle warm-gray borders (`#F3F4F6`) and soft elevation shadows, rounded corners (`16px`–`24px`)
- Reference Assets: Exact PL Creations logo artwork, 3D team/member illustrations, sidebar/card proportions, and typography hierarchy will be implemented in subsequent UI prompts without redesigning or substituting the references.
