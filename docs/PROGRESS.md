# CLIMENTO build progress

Last updated: Phase 1 (foundation). Nothing below is marked done unless it exists in this repository.

## Phases

| # | Phase | Status |
| --- | --- | --- |
| 1 | Foundation: project scaffold, full Prisma schema, SQL constraints, seed, location import tool, design system, homepage, core libraries, unit tests | **Built. See verification log for what was and was not run.** |
| 2 | Authentication and roles: registration (customer, provider, agency), login/logout, email verification, password reset, sessions, route guards, account settings | Not started |
| 3 | Public marketplace: explore and search (filters, sorting, pagination), location autocomplete, category/service/provider/agency pages, static and legal pages, CMS-backed content | Not started |
| 4 | Provider and agency dashboards: profile, portfolio and media upload, services, packages, availability, team invitations and permissions | Not started |
| 5 | Booking engine and customer dashboard: request, accept/reject, reschedule, cancel, timeline, double-booking protection | Not started |
| 6 | Payments: gateway adapters, signed webhooks, deposits, refunds, commissions, payouts, invoices | Not started |
| 7 | Messaging and notifications: conversations, read status, email, in-app, SMS and WhatsApp adapters, reminders | Not started |
| 8 | Reviews, disputes, support tickets, verification workflows | Not started |
| 9 | Admin dashboard: users, verification, categories, moderation, payments, refunds, promotions, subscriptions, CMS, reports, audit log, settings | Not started |
| 10 | Hardening and release: CSP, SEO and structured data per page, caching, end-to-end tests, deployment | Not started |

## Phase 1: what exists

- Root configuration: `package.json`, `tsconfig.json`, `next.config.ts` (baseline security headers), Tailwind with the brand palette, ESLint flat config, Vitest and Playwright configs, `.env.example`, `docker-compose.yml`, `.gitignore`, `README.md`
- `prisma/schema.prisma`: 53 models and 37 enums covering every entity in the specification, plus `PaymentWebhookEvent`, `NotificationDelivery`, `AuthToken`, `PackageAddOn`, `BookingAddOn`, `PayoutItem`, `PayoutAccount`, `ServiceArea`, `Country`, `PinCode`, `SubscriptionPlan`, `Promotion`, `CmsPage`, `FaqItem`
- `prisma/sql/001_constraints.sql`: exactly-one-owner checks, value checks, double-booking exclusion constraints, trigram indexes
- `prisma/seed.ts`: country, 28 states and 8 UTs, 40 categories (15 photography, 9 videography, 16 additional), 4 placeholder platform settings
- `scripts/import-locations.ts`: importer for the official India Post PIN directory CSV
- Libraries: `money` (paise, basis points, commission split, deposit, INR formatting), `permissions` (roles plus agency tenant isolation), `rate-limit`, `errors`, `api`, `env`, `slug`, phone and common Zod validators
- Booking state machine and slot-holding rules
- Homepage: hero with viewfinder search form, database-driven categories, featured and top-rated providers (with empty state), how it works, why CLIMENTO, become a professional, FAQ, header, mobile menu, footer, JSON-LD, robots, sitemap, 404, `/api/health`

## Verification log (honest)

Environment used to build Phase 1 had Node 22 and TypeScript but **no network access**, so packages could not be installed.

| Check | Result |
| --- | --- |
| Prisma relation consistency (custom offline checker: every relation has a matching back-relation, named relations match, `SetNull` only on optional relations, `fields` exist) | Passed: 53 models, 37 enums |
| `npx prisma validate` | **Not run** (Prisma CLI unavailable) |
| Unit tests: money, permissions and tenant isolation, booking state machine, rate limiter, slug and phone, seed data, schema-vs-constants enum sync | **43 of 43 passed**, run on Node with a small stand-in for Vitest's `describe/it/expect` |
| Vitest itself | **Not run** |
| `tests/unit/validations.test.ts` (Zod schemas) | **Not run** (Zod unavailable) |
| TypeScript strict check of the pure-logic modules and their tests | Passed, no errors |
| TypeScript check of React/Next code | Syntax-only check passed (0 syntax errors). Full `tsc --noEmit` **not run** |
| ESLint | **Not run** |
| `next build` | **Not run** |
| Playwright e2e | **Not run** |
| `prisma/sql/001_constraints.sql`, `prisma/seed.ts`, `scripts/import-locations.ts` | **Not executed** (no database) |

First thing to do on your machine: `npm install`, then `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
Version ranges in `package.json` were chosen from memory without resolving them; if any fails to install, adjust that range.

## Known gaps and decisions needed

- Homepage links point to routes that arrive later and will 404 until then: `/explore`, `/login`, `/register/professional`, `/register/agency`, `/providers/<slug>`, `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`, `/cancellation-policy`
- Logo: a temporary text wordmark is used. The official logo artwork was not available to the build; SVG/PNG variants go in `public/logos` in the branding step
- Hero photography: tonal placeholders until real images are added (`public/images/hero`, then set `image` in `hero-frames.tsx`)
- Placeholder business values in `prisma/seed.ts` need your confirmation: commission 10%, deposit 30%, provider response window 48 h, deposit window 24 h
- Tagline: this specification says "Creative Professionals. One Marketplace." and that is what the site uses. An earlier brief used "Click Memory Forever" and the logo says "Click Moment Forever"; choose one for the logo lockup
- Palette follows this specification (`#101C2C` navy). An earlier brief used `#202A44`; change `tailwind.config.ts` if that was intended
- Fonts: Manrope (headings) and Inter (body)
- No migrations are committed; generate them with `prisma migrate dev` (README)
- A Content-Security-Policy is not set yet (needs nonces; Phase 10)
- The in-memory rate limiter is per-process; use a shared store (e.g. Redis) before running multiple instances
- The administrator account is created in Phase 2 (needs password hashing); there is no default login
