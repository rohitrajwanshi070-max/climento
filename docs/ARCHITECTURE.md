# CLIMENTO architecture (Phase 1)

## Shape: modular monolith

One Next.js application. Each business domain gets its own folder under `src/features/<domain>/` holding its
queries/services, Zod schemas, types and (later) API route helpers. Routes in `src/app` stay thin: they parse
input, call a feature service, and render. Cross-cutting code lives in `src/lib`.

## Listing owners: Provider or Agency

A *provider* is an individual professional or studio profile. An *agency* is an organisation with team members.
Rows that either can own (services, portfolios, service areas, bookings, reviews, commissions, payouts,
subscriptions, availability) carry nullable `providerId` and `agencyId`. `prisma/sql/001_constraints.sql`
enforces that exactly one is set. Every agency row carries `agencyId`, so tenant isolation is a mandatory
`WHERE agencyId = <member's agency>` plus `agencyMemberCan()` in `src/lib/permissions.ts`.

## Booking

State machine in `src/constants/booking.ts`. A slot is held from ACCEPTED. Double bookings are prevented in
two layers: (1) a transaction that locks the provider row before checking/creating (booking phase), and
(2) a PostgreSQL exclusion constraint on (owner, time range) for slot-holding statuses (SQL file).
Booking amounts and the package are snapshotted at request time.

## Money

Integer paise in code, `Decimal(12,2)` in PostgreSQL, rates in basis points. `splitCommission()` rounds the
commission half-up and derives the professional's share by subtraction, so the parts always sum to the total.
Deposits round up and are capped at the total.

## Payments (Phase 6 design)

Gateway adapters (Razorpay, Cashfree, later Stripe) behind one interface. The browser never decides success:
only a signature-verified webhook marks a payment captured. Every webhook is stored once in
`PaymentWebhookEvent` (unique per gateway + event id), which makes processing idempotent and auditable.
Payout destinations are gateway references plus a masked label; raw bank numbers are never stored.

## Authentication (Phase 2 design)

Database-backed sessions: a random token in an HTTP-only, Secure, SameSite cookie; only its hash is stored.
Passwords hashed with a modern password hash; one-time email/reset tokens are hashed at rest. Every private
route and API handler re-checks the session and permission on the server.

## Locations

`Country > State > District > City? > Locality > PIN`. The India Post directory has no city level, so City is
optional and administrator-managed. Providers declare `ServiceArea` rows (state, district or city).

## What Phase 1 deliberately does not contain

Authentication, dashboards, search results, booking, payments, messaging, reviews, media upload and admin
screens. Their database models exist; their code does not.
