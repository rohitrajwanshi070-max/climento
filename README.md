# CLIMENTO

**Click Memory Forever**

An India-wide multi-vendor marketplace for photographers, videographers, cinematographers, editors, studios, agencies, camera operators, drone services and equipment rental. Built to help customers discover creative professionals across states, districts and cities.

> **Status: Marketplace, booking, payment, admin and operations foundations are under active development.** See [docs/PROGRESS.md](docs/PROGRESS.md) for exactly what is built,
> what has been verified, and what is still to come. Features not listed as done there do not exist yet.

## Stack

Next.js (App Router) | React | TypeScript | Tailwind CSS 3 | PostgreSQL | Prisma 6 | Zod | Vitest | Playwright

## Prerequisites

- Node.js 20.11 or newer
- PostgreSQL 15 or newer (or Docker Desktop, using the included `docker-compose.yml`)

## Setup (Windows PowerShell, from the project folder)

```powershell
# 1. Install dependencies (also runs `prisma generate`)
npm install

# 2. Start a local PostgreSQL (skip if you already have one)
docker compose up -d

# 3. Create your .env (never overwrites an existing one)
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

# 4. Check the schema, then create the tables
npx prisma validate
npx prisma migrate dev --name init

# 5. Apply the extra database constraints (see "Database constraints" below)

# 6. Seed states/UTs, categories and default settings (safe to re-run)
npm run db:seed

# 6. Run the app
npm run dev
```

Open <http://localhost:3000>. Health check: <http://localhost:3000/api/health>.

macOS/Linux: the same commands work; replace step 3 with `cp -n .env.example .env`.

## Database constraints

The initial schema migration and the PostgreSQL-specific constraints migration are committed under
`prisma/migrations/`. Apply both with the normal command:

```powershell
npx prisma migrate dev
```

The constraints migration enables `btree_gist` and `pg_trgm`, enforces provider/agency ownership rules,
prevents overlapping accepted bookings, and adds trigram search indexes. Test migrations against a local
development database before using any production data.

## India locations

`npm run db:seed` creates all 28 states and 8 union territories. Districts, PIN codes and localities come from
the official India Post "All India Pincode Directory" (data.gov.in). Download the CSV, then:

```powershell
npm run locations:import -- --file C:\path\to\pincode.csv --dry-run   # preview
npm run locations:import -- --file C:\path\to\pincode.csv             # import
```

No location data is hard-coded or invented. Rows whose state cannot be matched are skipped and listed.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development, production build, production server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm test` | Vitest unit tests (`tests/unit`) |
| `npm run e2e` | Playwright end-to-end tests (`e2e`) |
| `npm run db:validate` / `db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma helpers. None of them reset or drop data |

## Project layout

```
prisma/            schema.prisma, seed.ts, sql/ (hand-written constraints)
scripts/           one-off tools (location import)
src/app/           routes: (marketing), (auth), (dashboard) customer/provider/agency/admin entry points
src/components/    ui, layout, marketing, search, seo  (customer/provider/agency/admin arrive with their dashboards)
src/features/      one folder per domain: queries, services, validation, types
src/lib/           prisma, env, money, permissions, rate-limit, errors, api, validations
src/constants/     roles, booking state machine, categories, locations, FAQ
tests/unit/        Vitest tests        e2e/  Playwright tests
docs/              PROGRESS.md (status and verification log), ARCHITECTURE.md
```

## Design rules enforced in code

- **Money is never a float.** Amounts are integer paise (`bigint`) in `src/lib/money.ts` and `Decimal(12,2)` in the database.
- **Booking status changes go through one state machine** (`src/constants/booking.ts`).
- **Server-side authorization** and **agency tenant isolation** rules live in `src/lib/permissions.ts` (wired to routes in Phase 2).
- **Payments are trusted only from signed gateway webhooks** (Phase 6).

## Deployment (manual; no Netlify auto-deployment)

Pushing code to GitHub does not itself deploy this project. Do not connect this repository to Netlify or enable automatic deployments. Deployment will be configured deliberately in a later phase after the application, database migrations, environment variables and production checks are ready.

## Deployment (outline; finalised in Phase 10)

1. Provision managed PostgreSQL 15+ and enable the `btree_gist` and `pg_trgm` extensions.
2. Set the environment variables from `.env.example` on the host.
3. `npm ci && npx prisma migrate deploy && npm run build && npm start` (or deploy to any Next.js host).
4. Run `npm run db:seed` once, then import locations.
5. Add a Content-Security-Policy and put the app behind HTTPS (hardening phase).
