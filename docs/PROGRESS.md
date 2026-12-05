

### Admin notification delivery queue operations — 5 Dec 2026
- Replaced the fixed latest-150 delivery view with database-backed 25-row pagination and stable newest-first ordering.
- Added recipient/title search and channel/status filters; filter state is retained while paging and the clear action resets all filters.
- Per-channel status totals remain global across the queue, while result totals reflect the active filters. Recipient eligibility and the existing audited retry guard remain enforced.
- This is an admin queue usability improvement; provider credentials, scheduled worker configuration and real external delivery verification remain deployment-stage requirements.


### Booking engine edge-case hardening (5 Dec 2026)
- Added a shared strict future-start guard to provider and agency acceptance. A pending request whose event has started can no longer be accepted; agency acceptance rechecks the locked booking time before changing state.
- Agency booking creation now blocks self-booking by the agency owner or active team member, customer pending-request bursts, and duplicate active requests for the same agency/time window. Blocked attempts are audited.
- Added focused unit coverage for event-start boundaries and booking abuse signals.
- Existing payment/refund guardrails remain unchanged: paid, failed/in-flight, captured, partially refunded and refunded payment histories are not automatically cancelled/rescheduled through partner/customer cancellation flows.
- CI/CodeQL verification for this batch is pending.


### Agency booking rescheduling permissions and calendar ownership (5 Dec 2026)
- Customer reschedule requests now support both individual-provider bookings and agency-owned bookings, selecting the correct provider or agency calendar and notifying the listing owner.
- Reschedule decisions now support agency owners and active team members only when they hold the existing `agency.bookings.assign` permission; tenant ownership is checked again when the request is re-read under lock.
- Agency reschedule approval locks the agency calendar, then the original/proposed availability rows, booking and request; overlap checks remain scoped to the same agency. Payment-positive or payment-review bookings remain blocked and routed to support.
- Server actions accept agency roles and revalidate agency booking views. Automated typecheck, unit, browser and CI verification is pending for this commit; do not treat this module as verified until the workflow is green.


### Double-entry journal integrity monitor (5 Dec 2026)
- Added a read-only journal integrity evaluator for positive exact-paise amounts, balanced debit/credit totals, INR currency consistency, minimum journal line count, valid directions and duplicate immutable source references.
- Admin Payments now shows a separate integrity panel over the latest 500 journal transactions alongside the existing captured-payment/refund reconciliation sample.
- Added unit tests for balanced journals and each major invalid/duplicate condition. The monitor does not repair records or claim to reconcile bank/Razorpay settlement statements.


### Payout create-response finality guard (5 Dec 2026)
- RazorpayX create-transfer responses now always leave a valid payout in PROCESSING, including responses whose status text says processed, failed or rejected.
- The create response never posts payout ledger movements, sets processedAt or tells the partner that funds have arrived. Signed payout lifecycle webhooks remain the only path to PAID/FAILED transitions and financial postings.
- Unknown response statuses are placed ON_HOLD for manual reconciliation.
- Added unit coverage for terminal-looking and unknown create-response statuses. This does not activate live payouts or replace RazorpayX sandbox verification.
# CLIMENTO build progress

Last updated: Added a guarded administrator retry workflow for failed or abandoned Razorpay webhook events. The previous payout webhook hardening remains in this document; no live payouts or deployment are enabled.

### Admin payment webhook recovery
- Added an admin-only, rate-limited retry action for supported Razorpay events that have failed or whose processing lease has been abandoned for at least 15 minutes.
- Completed events, active processing leases, untouched received events and unsupported event types cannot be manually replayed.
- Retry reuses the original persisted signed event and existing idempotent payment/refund/payout reconciliation handlers; it does not accept a client-supplied gateway payload.
- Retry requests and outcomes are recorded in the audit log without exposing webhook payloads or signatures.
- Added unit coverage for failed, stale, active, completed, untouched and unsupported event states. CI verification for this commit is pending.

### RazorpayX payout webhook integrity regression coverage
- Extracted payout webhook entity validation, exact INR/paise/fund-account reservation matching and event-to-state transition rules into pure tested helpers.
- Added regression cases for zero, negative, fractional and unsafe amounts; invalid currency and destination; event/status mismatches; duplicate terminal events; conflicting terminal regressions; and valid payout reversal after a paid transfer.
- The webhook handler now uses the tested transition decision before changing payout state or posting ledger movements. It still requires a signed gateway event and an existing payout reservation; no webhook can create a payout or change its amount/destination.
- Live transfer activation remains gated on approved RazorpayX account credentials, KYC/legal review, sandbox event verification and bank reconciliation.

Last updated: Desktop/mobile agency-invitation E2E now completes the real seeded-session acceptance flow and verifies replay rejection. Cookie-authenticated payment and dispute-evidence mutation APIs also have browser regression coverage for cross-origin rejection and unauthenticated same-origin access. Latest CI and CodeQL both pass on commit dab375f.

### Paid cancellation admin review visibility
- Admin support inbox now identifies paid-booking cancellation review tickets separately, removes the internal classification prefix from the displayed subject, and shows the linked booking context.
- The inbox explicitly reminds staff to review captured payments, dispute holds and the applicable cancellation policy; opening a review request does not cancel the booking or issue a refund.
- Added unit coverage for the paid-cancellation ticket classification and subject presentation.
- TypeScript, ESLint, unit tests, production build, desktop/mobile Playwright and CodeQL passed on commit `dab375f`.

### Notification email safety regression coverage
- Same-origin notification destination resolution and HTML escaping are isolated in pure helpers and covered by unit tests for relative URLs, cross-origin URLs, protocol-relative URLs, JavaScript URLs, malformed base URLs and HTML metacharacters.
- The dispatcher uses these helpers before composing notification emails; untrusted notification titles and bodies remain escaped and external links are omitted.
- TypeScript, ESLint, unit tests, production build, desktop/mobile Playwright and CodeQL passed on commit `dab375f`.

## Phases

| # | Phase | Status |
| --- | --- | --- |
| 1 | Foundation: project scaffold, Prisma schema and migrations, seed, location import tool, design system, homepage, core libraries and tests | **Built; local verification still required.** |
| 2 | Authentication and roles: customer/professional/agency registration, login/logout, hashed passwords, database sessions, email verification and password reset, role guards, protected dashboard entry points | **Core flows and dashboard entry points built; Resend transport adapter is implemented, but production credentials/domain verification and end-to-end delivery checks remain.** |
| 3 | Public marketplace: provider/agency search, filters, sorting, pagination, location discovery, public profiles, service detail pages, legal and support pages | Professional and verified-agency directories built with keyword/category/location filters, sorting and 12-result pagination; live city autocomplete endpoint/component; public agency profiles; SEO-ready public service detail pages. Provider-owned services support existing booking requests. Agency-owned services now support customer booking requests against agency-published availability slots; agency owners and members with booking permissions can review requests and assign accepted work to active team members. Draft Terms, Privacy and Cancellation/Refund policy pages are now published at /legal/terms, /legal/privacy and /legal/cancellation; these require legal review and final business/grievance details before launch. Local verification required. |
| 4 | Provider and agency dashboards: editable profiles, portfolio/media upload, services, packages, availability, team invitations and permissions | Provider and agency dashboards include six-month booking-volume and completed-booking gross-value analytics; provider profile editor, portfolio manager, Cloudinary photo/video upload, service listings, package tiers and package add-ons implemented; availability calendar v1 implemented; agency owner dashboard, profile editing, invitation links, member permission controls, agency-wide availability calendar and agency service/package catalogue management implemented |
| 5 | Booking engine and customer dashboard: request, accept/reject, reschedule, cancel, timeline and double-booking protection | Customer booking request creation, professional booking inbox and provider accept/reject decisions implemented; agency booking requests, agency accept/reject inbox and team assignment v1 implemented; customer booking details, status timeline, safe cancellation for eligible unpaid PENDING/ACCEPTED bookings, and customer-requested rescheduling with professional approval implemented; paid cancellation/refund edge cases still require gateway-backed operational workflows |
| 6 | Payments: gateway adapters, signed webhooks, deposits, refunds, commissions, payouts and invoices | Razorpay deposit and balance checkout, server-side signature verification, signed/idempotent webhook processing, admin payment/refund review, safe pending-webhook monitoring, RazorpayX partner payout reservation and two-person transfer approval, partner bank destination onboarding/review, signed payout status reconciliation and payout UTR receipts implemented. Fully captured bookings now create one idempotent invoice draft inside the payment transaction, and admins can review drafts at /admin/invoices. Drafts are not GST tax invoices; billing identity, tax treatment, formal issuance and customer invoice delivery still require a compliant workflow. Production RazorpayX credentials/account activation and bank-side reconciliation operations remain. |
| 7 | Messaging and notifications: conversations, email delivery, in-app, SMS and WhatsApp adapters, reminders | Booking-scoped messaging with older-message pagination, read receipts and 15-second foreground refresh; in-app notifications with unread filters; verified-account notification events now enqueue email deliveries transactionally; a CRON_SECRET-protected, SKIP LOCKED batch dispatcher sends through the Resend adapter and records SENT/FAILED/SKIPPED states. admin email delivery queue with audited manual retry, stale-worker recovery and same-origin-only notification links now implemented; SMS/WhatsApp providers, delivery/bounce monitoring and true websocket push remain |
| 8 | Reviews, disputes, support tickets and verification workflows | Customer reviews, admin moderation, provider rating aggregates, customer/provider/agency/admin-visible dispute conversations, private evidence-file uploads and secure downloads, dispute evidence notes, admin decision workflow, financial reconciliation and support ticket workflows v1 implemented; automated refund adjudication remains deliberately separate from dispute decisions and requires an audited gateway-backed refund workflow |
| 9 | Admin dashboard: users, verification, catalogue, bookings, payments, refunds, promotions, subscriptions, CMS, reports and audit log | Protected admin landing page with live failed-payment, pending-refund and pending-payout counters; verification queue, support, reviews, disputes, Razorpay payment/refund overview, catalogue moderation, payout operations v1 (atomic booking-level reservation into a manual review queue with verified RazorpayX fund-account checks and duplicate prevention; no transfer is initiated), audit log and database-backed operations reports with CSV export implemented. Promotion campaign management is available at /admin/promotions with percentage/fixed discounts, booking minimums, optional caps, date windows, usage limits, pause/activate controls and audit events. CMS draft/publish editing is available at /admin/content. Subscription plan catalogue administration, protected subscription operations visibility at `/admin/subscriptions`, and public CMS route integration are implemented. Paid recurring billing and gateway renewal lifecycle remain separate activation work. |
| 10 | Hardening and release: CSP, SEO/structured data per page, caching, end-to-end tests, production deployment | Added same-origin checks and bounded JSON parsing to payment and portfolio mutation APIs, stricter Cloudinary resource verification, backup/restore scripts, CodeQL and Dependabot configuration, and a production-readiness runbook. Existing CSP, security headers, health probes and CI remain. **Production launch is still blocked** on production Redis credentials/monitoring, host monitoring/alerts, independent security review, production credentials, verified restore drill and operational/legal sign-off |

## What is currently in the repository

### Foundation
- Next.js App Router, TypeScript, Tailwind design system, ESLint, Vitest and Playwright configuration.
- Prisma/PostgreSQL schema covering customers, professionals, agencies, services, portfolios, availability, bookings, payments, payouts, reviews, support and administration.
- Initial database migration and the SQL constraints migration are committed under `prisma/migrations/`.
- Seed data for India, all 28 states and 8 union territories, service categories and initial platform settings.
- India Post PIN-code/location CSV importer.
- Shared libraries for money calculations, permissions, rate limiting, API errors, environment validation and booking state rules.
- Marketing homepage, category catalogue at `/explore`, header/footer, FAQ, SEO metadata, sitemap, robots and health endpoint.

### Agency onboarding completion (code implemented; CI verification pending)
- Agency owners can invite an email address even when the invitee has not registered yet. Existing accounts with a non-team role are rejected rather than silently converted.
- Invitation tokens are high-entropy, stored only as hashes, expire after seven days, and are checked again inside the account-creation transaction.
- New invitees create an `AGENCY_MEMBER` account from the token page; the submitted email must match the invitation. The account receives a separate email-verification token and does not gain agency access until the verified account explicitly accepts the invitation.
- Existing team-member accounts can sign in and accept; wrong-role accounts are asked to sign out. Expired, revoked, used and mismatched-email invitations do not create memberships.
- Acceptance is serialized per user and the invitation is claimed atomically to prevent duplicate or cross-agency acceptance races. Team permissions remain tenant-scoped and owner-controlled.
- Remaining external checks: production Resend sender/domain verification and full Playwright coverage of new account → verify email → sign in → accept, plus revoked/expired/duplicate invitation cases.

### Dispute evidence and response workflow (code implemented; CI verification pending)
- Customers, assigned professionals, permitted agency members/owners and administrators can attach JPG, PNG, WEBP, MP4, MOV, WEBM and PDF evidence to an active dispute.
- Upload signatures are issued server-side only after role, verified-email, dispute-participant, file-type and size checks. Files are uploaded as Cloudinary authenticated assets rather than public portfolio media.
- Cloudinary upload completion is independently verified against the Admin API before metadata is stored. Evidence is limited to 10 files and 100 MB combined per dispute; image/PDF files are capped at 10 MB and videos at 50 MB. Signed uploads disallow overwriting an existing evidence object.
- Evidence download requests re-check dispute participation and issue a short-lived (10-minute) authenticated Cloudinary download URL. Evidence metadata is private and audit logged.
- Customer, professional, agency and admin dispute views show the evidence list; only active disputes accept new evidence. Admins can review files and record decisions. A dispute decision never directly issues a refund; the separate gateway refund workflow remains the financial authority.
- Remaining external checks: production Cloudinary credentials/account settings and browser-level tests of authenticated uploads, cross-party denial, file limits, expired download links and mobile upload UX.

### Production hardening
- Cookie-authenticated payment and portfolio JSON endpoints now reject cross-origin requests, enforce JSON content type and bounded request bodies, and return no-store responses for sensitive operations.
- Cloudinary completion checks now validate the resource type, expected account URL, safe public-ID segments, supported format, ownership and byte-size ceiling before storing an asset.
- PostgreSQL custom-format backup and guarded restore scripts are available through `npm run db:backup` and `npm run db:restore`; see `docs/PRODUCTION-READINESS.md` for recovery and launch procedures.
- GitHub CodeQL analysis and weekly Dependabot update proposals are configured. These are automated safeguards, not a substitute for manual security review.
- **Known blocker:** a shared atomic Redis limiter is integrated across the audited authenticated mutation actions and payment/portfolio mutation APIs. Public read-only and infrastructure endpoints retain endpoint-specific controls; final branch-wide source audit and CI verification remain. Redis credentials, monitoring/alerts, independent security review and a verified off-host restore drill are still required before public launch.

### Authentication foundation
- Customer registration at `/register`.
- Professional registration at `/register/professional`.
- Agency owner registration at `/register/agency`.
- Standalone agency team-member registration at `/register/team-member`; registration does not grant agency access. The verified account must still receive and accept an owner-issued invitation.
- Login/logout, server-side role guards and role-based dashboard redirects.
- Password hashing with Node scrypt, database-backed sessions, one-time hashed tokens, email verification and password reset.
- Account settings screen includes profile editing, customer marketing preferences, email verification resend, password change and sign-out-other-sessions controls.
- Resend adapter handles verification, password-reset and notification delivery; production credentials/domain verification and end-to-end delivery evidence remain.
- Agency invitations now send a role-specific email through the shared Resend adapter when configured, while retaining a secure copyable link if delivery is unavailable.

### Protected dashboard entry points added
- `/customer`, `/provider`, `/agency` and `/admin` now have role-protected landing pages.
- Customer rescheduling v1: customers with a future unpaid ACCEPTED booking can request a different future provider availability slot of the same duration. The original time remains reserved until the professional approves. Professionals review requests in `/provider/bookings`; approval atomically releases the old slot, reserves the new slot, updates the booking schedule and timeline, and notifies the customer. Rejection leaves the original schedule unchanged. A partial unique database index permits only one pending reschedule request per booking. Requests involving recorded/in-progress payments are directed to support.
- Admins can now send official, auditable responses inside active dispute threads at `/admin/disputes`; responses are stored as dispute messages, visible to all booking participants, and trigger in-app notifications. The existing decision form remains separate, so an admin reply does not resolve a dispute or initiate a refund.
- `/admin/disputes` provides a protected booking-dispute inbox. Customers can raise one active dispute from an eligible booking details page, select a delivery, missing deliverables, quality, service, booking/payment or other issue, and describe what happened. Booking-level row locking prevents concurrent active disputes for the same booking. The professional receives an in-app notification; administrators can move a dispute into review, resolve it for either party with a required written note, or close it. Customers can view dispute status and the recorded decision from their booking details. This v1 does not include evidence uploads, provider/customer dispute messaging, automatic booking-status changes or payment-gateway refunds.
- `/admin/reviews` provides a protected moderation queue. Customers can submit one 1–5 star review for a completed booking; reviews remain private until an administrator publishes them. Publishing updates the provider/agency average rating and count transactionally, and customers receive an in-app decision notification. Published reviews appear on professional profiles.
- `/support` provides a protected Support Center for customers, professionals and agency accounts. Users can create a support request with an optional booking reference, follow their own ticket thread and reply; only the requester and administrators can view a ticket. Administrators can review the support inbox at `/admin/support`, reply and update status. Replies and status changes create in-app support notifications. Production email/SMS/WhatsApp delivery and internal staff notes are not implemented.
- `/messages/[bookingId]` provides a private booking-scoped conversation for the customer, provider account, agency owner and the currently assigned active agency member. Every read/send checks current booking ownership or assignment and conversation membership on the server; unrelated agency members and administrators are not granted chat access. Messages are plain text (React-escaped), limited to 4,000 characters, rate-limited, stored in the existing Conversation/Message tables, shown newest-first with cursor-based older-history loading, and create in-app notifications for the other booking participants. Chat links are available from customer booking details and the relevant professional/agency booking inbox. Attachments, typing indicators, read receipts UI, real-time sockets and external message delivery are not implemented.\n- `/notifications` provides a protected in-app notification center for all signed-in account roles, with unread highlighting, an unread-only filter, safe internal navigation links, individual read actions and a mark-all-as-read action. Booking request, accept, reject (including competing slot requests) and customer cancellation events create notifications transactionally for the other party.
- Customer dashboard reads the signed-in customer's booking counts, upcoming bookings, recent bookings and saved-creative count from PostgreSQL. Each booking links to `/customer/bookings/[id]`, where only the owning customer can view event details, payment summary and chronological status history. Customers may cancel their own future unpaid PENDING or ACCEPTED bookings with a reason; cancellation is transactional, records history and releases an accepted professional availability slot. If a payment is started/recorded, or the booking has progressed beyond ACCEPTED, online cancellation is blocked and the customer is directed to support. Saved-list management and profile settings are not implemented.
- Provider dashboard reads the signed-in professional's service counts, portfolio count, upcoming booking count, future available slots, verification state, experience and starting price from PostgreSQL.
- Professional profile editing is available inside `/provider`: display name, headline, bio, experience, public contact number and website. The server action enforces the PROVIDER role, validates fields, rate-limits updates and writes only the signed-in provider's own profile. Profile slugs are updated with collision handling.
- `/provider/portfolio` now supports creating, editing, deleting and publishing portfolio projects. Publishing requires at least one ready media asset; draft project media stays private and becomes public only when the project is published. The upload flow uses short-lived signed Cloudinary upload parameters, verifies uploaded resources with Cloudinary's authenticated Admin API, checks file formats and size limits, and stores verified metadata in `MediaAsset`. Image limit: 15 MB; video limit: 100 MB. Cloudinary credentials must be configured in the server environment before uploads can work.
- `/provider/services` now supports provider-owned service listings, category selection, tags, summaries, descriptions, Basic/Standard/Premium/Custom packages, INR pricing, coverage/delivery details, inclusions and paid add-ons. Services remain drafts until at least one active package exists; removing the last active package automatically returns a published service to draft. Archiving preserves historical package and booking references.
- `/provider/availability` lets a professional add future IST time ranges as Available or Blocked, review the next 60 days, and remove their own future non-booked entries. The server rejects past times, overlapping calendar entries and overlapping active bookings.
- Verified public professional profiles now show available booking slots and allow a customer to select a published service package, event details and an available time to submit a booking request. Requests are created as `PENDING`, save a price/package snapshot and initial booking-history record, and validate customer email status, provider verification, service/package publication and already-reserved bookings. Multiple customers may request the same open slot; the first professional acceptance wins and the other pending requests for that time are automatically rejected. The selected availability row is locked during the overlap check. No payment is collected in this first booking-request slice; payment checkout remains for a later phase.
- `/provider/bookings` provides a professional-only inbox for customer requests and recent decisions. Professionals can accept or reject only their own `PENDING` bookings. Acceptance locks the booking and its matching availability row, rechecks slot conflicts, marks the availability `BOOKED`, and moves the booking to `ACCEPTED` with a history entry; the slot is then held while deposit verification is pending. Rejection moves the request to `REJECTED` with history and leaves the availability open. Customer and professional dashboards are revalidated after a decision. No payment is collected or marked paid.
- Agency dashboard v1 now loads the signed-in owner's or active member's agency workspace, shows service/portfolio/booking/team metrics, links to the public agency profile, lists current and invited members, and lets the agency owner update public business details. Agency owners can create 7-day single-use invitation links for existing verified AGENCY_MEMBER accounts, revoke pending invites, assign supported team roles, explicitly edit fine-grained permissions, and suspend/reactivate members. Invitation acceptance checks the signed-in account's verified email and role, hashes tokens at rest, and claims invitations transactionally. Production invitation email and a dedicated team-member self-registration flow are not implemented; owners must share generated links manually with existing AGENCY_MEMBER accounts.
- `/agency/availability` lets authorized agency owners/members publish agency-wide Available/Blocked time slots for the next 60 days. Public agency service pages now accept customer booking requests against these slots. Requests are stored as agency-owned `PENDING` bookings with package/price snapshots and notify the agency owner.
- `/agency/bookings` provides a permission-scoped agency inbox. Authorized users can accept/reject pending requests; acceptance locks and reserves the matching agency slot. Authorized staff can assign accepted bookings to active non-owner team members. Assignment is recorded in booking history and notifies the assigned member and customer. Agency bookings remain unpaid until payment integration is implemented.

### Security hardening v1\n- `next.config.ts` sends `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS, `X-Permitted-Cross-Domain-Policies` and `X-DNS-Prefetch-Control` headers.\n- `src/middleware.ts` preserves the existing early cookie gate and adds a fresh per-request CSP nonce for authentication, account, dashboard, messaging, notification and support routes. The nonce and CSP are forwarded to Next.js so framework scripts can receive the nonce. Production CSP does not enable `unsafe-eval`; development-only eval and HMR websocket sources are enabled only outside production. Cloudinary image, media and upload API origins are explicitly allowed.\n- Nonce CSP is intentionally scoped to application/auth routes for now: Next.js nonce-based CSP requires dynamic rendering, so public SEO pages retain their existing static-generation and caching behavior. Public-route CSP will need a separate strategy before launch.\n\n## Verification status

The repository includes unit tests and Playwright configuration, but the latest branch changes have **not been verified by a full local install/build/test run in this environment**.

Run these on the Windows project folder after pulling the branch. The support, review, dispute, messaging, CSP middleware and latest marketplace updates need local verification:

```powershell
npm install
npx prisma validate
npm run typecheck
npm run lint
npm test
npm run build
```

Then start the app with `npm run dev` and manually test customer, professional and agency registration/login. Database-backed flows require PostgreSQL and a correctly configured `.env`.

## Remaining work (current audit — 4 December 2026)

The following items are genuinely outstanding or require evidence; do not treat an existing V1 module as absent.

1. **Code verification:** latest-commit Prisma validation, clean migration replay, TypeScript, ESLint, unit tests, production build and desktop/mobile Playwright must all finish successfully. The current GitHub CI run is still pending at the time of this audit.
2. **Agency onboarding:** standalone team-member self-registration is implemented; agency access remains invitation-only and requires verified email plus owner-issued invitation acceptance. Direct registration through a tokenized invitation is not yet implemented. Invitation email uses the shared Resend adapter; production sender/domain setup and delivery verification remain.
3. **Agency operations:** per-member calendar blocking exists. Add deeper authenticated cross-tenant tests, reassignment race tests and member-specific assignment/availability rules where product policy requires them.
4. **Marketplace quality:** enrich location filters and service-area discovery, verify the imported LGD/location data against the production database, finish page-specific structured data and manually inspect actual desktop/mobile rendering and empty/error states.
5. **Booking/payment assurance:** run authenticated end-to-end booking and cancellation flows; Razorpay test-mode checkout, partial/full/duplicate/concurrent refunds, webhook replay and failure scenarios; reconcile gateway settlements against bank reports. Existing integrations are not evidence of gateway certification.
6. **Payout operations:** production RazorpayX marketplace capability, partner KYC, signed transfer outcomes and bank reconciliation must be approved and tested. Current internal review workflows must not be represented as escrow or completed transfers.
7. **Trust and evidence:** private dispute/verification evidence storage with authorization, retention/deletion and malware scanning; adversarial tests for off-platform contact obfuscation and cross-account access.
8. **Communications:** production Resend credentials/domain, SPF/DKIM/DMARC, bounce/delivery monitoring; SMS/WhatsApp and real-time push remain future integrations.
9. **Admin/finance:** validate reconciliation, dispute exports, refund queues, subscription expiry and admin permissions with representative data and regression tests.
10. **Release operations:** caching-compatible public-route CSP strategy, accessibility and Core Web Vitals audit, error/uptime monitoring, Redis operations, off-host backup restore drill, incident/rollback rehearsal and legal/tax review.
11. **Business decisions:** approve commission, deposit, provider response window and deposit payment window; current seed defaults are placeholders. Confirm final brand artwork and hero photography.

## Development boundary

Do not enable paid recurring subscriptions at launch: free provider onboarding and commission on successful bookings remain the agreed initial business model. Do not activate live payments, automatic payout or deployment merely because code has been added.

## Decisions still needed before launch

- Confirm platform commission, booking deposit, provider response window and deposit payment window. Current seed values (10%, 30%, 48 hours and 24 hours) are placeholders, not approved business rules.
- Confirm the final official logo artwork and hero photography. Current branding still includes a wordmark/brand mark asset and homepage visual placeholders; inspect the actual local rendering before replacing assets.
- Production email provider and payment gateway accounts/keys must be configured by the project owner. Never commit secrets to GitHub.
- A shared rate-limit store is needed before running multiple app instances; current limiter is process-local.
- Nonce-based CSP currently protects auth and signed-in application routes. Extend coverage to public SEO routes using a caching-compatible strategy before launch.

## Deployment rule

Keep deployment manual. Do not connect the GitHub repository to Netlify or enable automatic deployments. Pushing to GitHub must not publish the site.


## Partner payout reservation v1
- Admins can reserve an individually eligible completed-booking payable from `/admin/payouts` into a `PENDING` manual review payout record.
- The server locks the booking and rechecks the accrued commission, completed booking status, exact completion ledger allocation, captured funds after processed refunds, active disputes, pending refunds and a verified RazorpayX fund account before creating the payout and its unique booking item.
- The unique `PayoutItem.bookingId` constraint prevents a booking from being reserved for payout twice. The reservation, audit entry and partner notification are committed in one serializable transaction.
- Queueing is not approval or a bank transfer. No RazorpayX transfer API is called, no payout is marked paid, and no payable ledger balance is released. Actual transfers still require a separately reviewed integration, signed payout webhooks, idempotency and settlement reconciliation.
- A partner must have a verified payout account with a gateway fund-account reference before the admin queue action is enabled. Raw bank details are not displayed or stored by this workflow.

## Professional verification v1
- Professional accounts and agency owners can submit business identity details and a public website/portfolio reference from their dashboard.
- Admins review pending requests at `/admin/verification`, approve or reject with a reason, and decisions update the existing Provider/Agency verification status and verified timestamp.
- Submission and moderation create in-app notifications and immutable audit-log entries; server actions derive account identity from the authenticated session and enforce role checks and rate limits.
- Database constraints enforce exactly one target (provider or agency) and at most one pending request per target.
- Government ID uploads are deliberately not enabled in this version. The current media upload setup is not confirmed to provide private authenticated document storage; do not send Aadhaar, PAN, bank information or sensitive identity documents through the form. A private document-storage and authorized-viewing workflow is required before adding document uploads.
- Local Prisma validation, typecheck, lint, unit tests and production build must be run after pulling this commit.


## Razorpay payments v1
- Accepted provider and agency bookings can create a Razorpay deposit order from the customer booking details page. Order amounts are calculated in integer paise from the saved booking deposit balance; the server derives the booking/customer relationship and never trusts a browser-supplied amount.
- Checkout signatures are verified server-side and the payment is independently fetched from Razorpay before it can be marked captured. A valid captured payment updates the booking's paid amount and confirms the booking once the requested deposit is covered.
- `/api/webhooks/razorpay` validates the HMAC against the exact raw request body, records event IDs for idempotency, and processes captured/failed payment and refund events. Never expose Razorpay secret or webhook secret in browser code.
- Administrators can review recent payments at `/admin/payments` and request a refund of the remaining captured amount. Refund completion is not assumed from the API request; the signed Razorpay webhook updates the final refund state.
- Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in the hosting environment and configure the Razorpay webhook URL as `https://YOUR-DOMAIN/api/webhooks/razorpay` and subscribe to `payment.captured`, `payment.failed`, `refund.processed` and `refund.failed`. Do not commit credentials.
- **Not an escrow or automatic provider payout system:** funds settle to the platform's Razorpay merchant account under its gateway agreement. Provider/agency split settlement, linked-account onboarding, KYC, payout scheduling and actual transfers require a separately approved Razorpay Route/marketplace setup and are not enabled in this v1. Do not advertise customer funds as escrow-protected until that setup and legal review are complete.
- Test mode credentials and webhook events must be exercised before enabling live payments. Local typecheck, lint, unit tests and production build are still required for this commit.


## Double-entry financial ledger v1
- Added LedgerTransaction and LedgerEntry tables with a unique source reference, INR-only positive entry constraints and immutable-by-application posting semantics.
- Verified Razorpay captures post a balanced journal entry in the same PostgreSQL transaction as the payment capture and booking paid-amount update: debit RAZORPAY_CLEARING, credit BOOKING_FUNDS_PAYABLE.
- Successfully processed Razorpay refunds post the exact reverse movement in the same transaction as the refund state change: debit BOOKING_FUNDS_PAYABLE, credit RAZORPAY_CLEARING.
- Source-level uniqueness prevents a payment or refund from being posted twice. The payment/refund state transitions and ledger posting commit or roll back together.
- Added integer-paise ledger helper invariants and unit tests. /admin/ledger displays recent journal entries and debit/credit totals by account; access is restricted to ADMIN and SUPER_ADMIN.
- This ledger currently records gross gateway cash movements and the matching booking-funds liability. It does not yet recognize earned commission, calculate provider payable balances, execute payouts, or backfill historical transactions. Existing Razorpay settlement remains to the platform merchant account; no escrow or split payout is implied.
- The existing timestamp-normalization migration was moved after the reschedule and verification table-creation migrations; it previously appeared before the tables it alters and would fail on a clean database. This reorder is intended for the not-yet-deployed branch. If any database has already applied the old migration history, stop and reconcile its _prisma_migrations state before pulling/applying this reordered history.
- Apply migrations only after taking a database backup. CI now starts a clean PostgreSQL service and runs prisma migrate deploy before typecheck, lint, tests and build.


## Booking balance payments v1
- Customers can now pay the remaining package balance after the booking deposit is captured and the booking is confirmed.
- The server calculates the payable amount from the saved booking total, deposit and amount-paid values; it does not accept an amount or payment kind from the browser.
- Deposit and balance orders use separate payment kinds and idempotency keys. Captures continue to be independently verified and posted to the immutable double-entry ledger.
- Balance collection is disabled until the deposit is fully paid, and payment is unavailable for cancelled, disputed, rejected or completed bookings.
- Provider settlement, commission recognition and automatic payouts remain separate future work; this change does not imply escrow or split settlement.


## Booking lifecycle and commission allocation v1
- Professionals and authorized agency managers can move a confirmed booking to IN_PROGRESS, then mark the work COMPLETED from their booking inbox.
- Completion is guarded by a booking row lock and requires the net captured Razorpay amount to equal the saved booking total exactly, no active dispute, no pending/processing refund and no existing commission record. Browser-supplied amounts are never accepted.
- Completion atomically creates the booking's Commission record and a balanced ledger allocation: debit BOOKING_FUNDS_PAYABLE; credit PLATFORM_COMMISSION_REVENUE and SERVICE_PARTNER_PAYABLE (a shared liability control account for individual professionals and agencies). The saved booking commission snapshot is used; settings or package edits cannot change an existing booking's rate.
- Completion is idempotent for an already-completed booking with its commission record. A unique ledger source and unique commission booking relation prevent duplicate financial recognition.
- This recognizes provider/agency payable only. It does not transfer money, create a payout batch, onboard a Razorpay Route account or provide escrow. Payouts remain a separate, manually controlled future workflow.
- The customer can continue paying the outstanding balance after work starts; the checkout and webhook guards allow BALANCE captures in CONFIRMED and IN_PROGRESS only. Customer disputes and refunds block completion while active/pending. Admin dispute resolution and refund accounting need a separate policy for reversing already-accrued commission before any payout feature is enabled.


## Professional earnings dashboard v1
- Added a read-only `/provider/earnings` page scoped to the signed-in provider account.
- Shows lifetime booking value, saved platform commission, calculated provider net, accrued payable and payout items marked PAID.
- Lists recent booking allocations and payout status using the booking's saved commission record and related payout item. It never exposes full bank details or creates a payout.
- The UI explicitly distinguishes an accrued ledger liability from a real bank/UPI transfer. Actual payouts remain disabled until an approved payout provider integration, verification and controlled admin workflow are implemented.


## Super-admin platform settings v1
- Added a protected `/admin/settings` page for changing the default Climento commission and customer booking deposit percentages.
- Only SUPER_ADMIN can view or update these financial defaults; ADMIN accounts cannot access the page or server action.
- Values are validated server-side as basis points (0–100% commission; 0.01–100% deposit), saved to PlatformSetting and recorded in AuditLog within one database transaction.
- The defaults are snapshotted into newly created bookings. Existing bookings retain their saved commission and deposit amounts; provider-specific commission overrides continue to take priority.
- This is configuration only: it does not enable escrow, split settlement, bank transfers or payout execution.


## Admin audit log v1
- Added a protected read-only `/admin/audit` activity timeline for ADMIN and SUPER_ADMIN accounts, using the existing `admin:audit_read` staff permission boundary.
- Shows the latest 100 audit events newest first, including action, entity, actor and IST timestamp.
- Platform commission/deposit setting events expose their before-and-after values; arbitrary metadata from other event types is not rendered in the UI.
- No audit records can be edited or deleted from this interface.

- Added unit coverage for percentage-to-basis-point parsing, invalid percentage rejection and display formatting. Build review also removed an unused session binding from the settings page.


## Partner payout operations v1
- Added a protected read-only `/admin/payouts` control center for ADMIN and SUPER_ADMIN accounts.
- Shows accrued commission allocations from completed bookings that have no payout item, no active dispute and no pending/processing refund; checks the net captured payment amount after refunds and requires a verified payout destination before marking an item ready for review.
- Displays partner payable, saved commission, verified masked destinations and the latest 100 payout records.
- Added pure integer-paise eligibility checks and unit tests for underpayment, missing destination, invalid allocation and zero payable.
- No payout records are created or changed; no payout is approved, marked paid, or transferred. Gateway fund-account creation, idempotent payout initiation/webhooks, reconciliation and admin payout approval remain gated on an approved marketplace payout provider.


## Production email transport adapter v1
- Added a server-only Resend HTTP adapter for verification and password-reset messages. The application continues to use the same EmailMessage interface, so auth flows do not depend on a vendor SDK.
- Production delivery requires server-side RESEND_API_KEY and EMAIL_FROM. Missing configuration, provider rejection, timeout or network failure returns delivered=false; the application does not claim that an email was sent.
- Development continues to print email content to the local terminal for testing. No email secrets are committed.
- Before launch: configure a verified sending domain/from address, set credentials in the deployment secret manager, test verification and password reset end to end, and monitor provider delivery/bounce events. SMS and WhatsApp are not included.


## Public marketplace policies v1
- Added public Terms of Service, Privacy Policy and Cancellation/Refund Policy pages and linked them from the site footer.
- The pages explicitly mark themselves as drafts, avoid inventing cancellation windows/refund percentages, explain platform booking/payment boundaries and identify missing legal-entity/grievance details.
- These drafts are not legal advice and are not launch-approved. Indian legal counsel must review them; the business identity, grievance/privacy contact, exact refund/cancellation matrix, retention schedule and vendor disclosures must be completed before paid launch.

 
## Account settings v1
- Added a protected /account page for every signed-in role with profile name/phone updates, email verification status and resend action, password change, and sign-out-other-devices control.
- Reuses existing server actions and validation, rate limits sensitive operations, keeps email address immutable in self-service, and revokes other sessions after a password change.
- Added a direct Account shortcut to the signed-in dashboard header.
- Release check: verify the account page for each role and test email delivery with a verified Resend sender before launch.


## Service catalogue moderation v1
- Professional service listings now enter `PENDING_REVIEW` when submitted for publication; they are not made public immediately. Moving an already-published listing back to draft remains available.
- Added an admin moderation queue at `/admin/catalogue` for provider and agency service listings, with package/pricing context and account verification status.
- Approval requires at least one active package, publishes the listing, refreshes the provider's starting-price summary, notifies the listing owner and writes an audit event. Rejection requires a written reason, keeps the listing private, notifies the owner and records the decision.
- Admin actions re-check the pending status under a row lock to prevent duplicate or conflicting moderation decisions. This is a listing-content review, not a substitute for identity verification or a guarantee of service quality.


## Database-driven category administration
- Added an admin category manager at `/admin/categories` for the three existing catalogue groups: Photography, Videography and Additional services.
- Admins can create categories with a readable slug and optional description. New categories start inactive and must be explicitly activated before appearing in public discovery or provider service setup.
- Existing categories can be activated/deactivated and featured/unfeatured. Every change is audited; hiding a category preserves its services, bookings and historical references.
- Category administration uses server-side role checks, schema validation, rate limits and transactional audit writes. Category removal and destructive renaming are intentionally not offered.


## Admin operations reporting v1
- Added a protected read-only `/admin/reports` dashboard with database-backed counts for customers, professionals, agencies, bookings, captured payment records, disputes, support tickets, pending verification, payouts and ledger transactions.
- Added a direct entry from the admin workspace. The report intentionally shows record counts rather than implying that a payout record proves a bank transfer or that captured payment counts equal reconciled revenue.
- This is an operational snapshot, not a full accounting statement. Financial totals, CSV exports, date-range filtering and reconciliation exception reports remain separate work.
- Verification is pending the repository CI run; the GitHub connector can commit source but cannot execute the project's local PostgreSQL-backed test/build commands in this session.

### Latest development update — 2 December 2026

- Public professional, agency and service detail pages now emit canonical URLs plus Open Graph and Twitter metadata. Verified provider/agency cover images are reused for social previews when available; service pages publish clean canonical URLs and descriptive share metadata.
- /admin/reports now shows database-backed operational counts for customers, professionals, agencies, bookings, payments, disputes, support, verification, payouts and ledger entries. /admin/reports/export provides a role-protected, private/no-store CSV export.
- The admin landing page links directly to the operational areas; reports are restricted to ADMIN/SUPER_ADMIN.
- /sitemap.xml now discovers active, verified professional and agency profiles plus published services whose category and owner remain active. It excludes private dashboards and unverified/inactive marketplace accounts. If PostgreSQL is temporarily unavailable, it safely falls back to the homepage URL.
- GitHub Actions validates the Prisma schema, applies migrations to a clean PostgreSQL database, runs TypeScript, ESLint, unit tests and a production build. Latest successful run before this sitemap update: https://github.com/rohitrajwanshi070-max/climento/actions/runs/46835133151
- Actual marketplace payouts, external KYC, production email/media credentials, legal review, live payment/refund reconciliation and production monitoring remain gated; no live fund transfer or escrow is claimed.

## Private-response caching and browser isolation hardening — 2 December 2026
- Middleware now marks every matched authenticated dashboard and authentication-flow response, including login redirects, as `Cache-Control: private, no-store, max-age=0` so personal, booking and financial data is not retained by browser or intermediary caches.
- Added Cross-Origin-Opener-Policy, Origin-Agent-Cluster and legacy download hardening headers to the global baseline response headers.
- Existing nonce-based CSP remains on auth and signed-in routes; public SEO pages remain statically cacheable and are not forced through nonce middleware.
- This is defense-in-depth, not a substitute for server-side authorization, secure cookies, TLS or deployment-level cache configuration.


## Health endpoint separation — 2 December 2026
- Added `GET /api/health/live` as a lightweight process liveness probe that does not depend on PostgreSQL and exposes no runtime diagnostics.
- Kept `GET /api/health` as the database readiness probe; it returns 503 when PostgreSQL is unavailable and no longer writes raw database-driver errors to application logs.
- Both health responses are explicitly non-cacheable and include a content-type hardening header. Deployments can use liveness and readiness separately to avoid restarting a healthy app merely because its database is temporarily unavailable.


## Read-only payment-to-ledger reconciliation — 2 December 2026
- Added a pure reconciliation evaluator and unit tests for capture postings, processed refund totals, and refund ledger movements.
- Added a protected admin payment report that checks the latest 100 captured/refunded payment records against immutable ledger entries and surfaces exceptions without changing records.
- This verifies internal database/ledger consistency only. It does not query Razorpay settlements, bank statements, or execute payouts; external settlement reconciliation remains a separate operational integration.


## Payout review export — 2 December 2026
- Added an admin/super-admin-only, no-store CSV export for the accrued payout review queue and latest recorded payout history.
- Export contains only masked payout destinations, never full bank/account identifiers; cells are protected against spreadsheet formula injection.
- The export is a review snapshot, not approval, transfer instruction, or evidence of bank settlement.


## CSV export hardening — 2 December 2026
- Extracted reusable CSV cell escaping and row serialization into `src/lib/csv.ts`.
- Spreadsheet formula neutralization now handles formula markers after leading whitespace/control characters and leading tab/CR/LF, alongside standard quote/comma escaping.
- Added unit tests for formula prefixes, CSV quoting, line endings and empty cells; payout export now uses the tested serializer.



## In-memory rate limiter resource hardening — 2 December 2026
- Bounded the in-process fixed-window limiter to 20,000 distinct keys by default; when full, it first sweeps expired buckets and then evicts the oldest active bucket only when necessary.
- Added validation for positive safe-integer limits/windows/capacity and rejected empty limiter keys.
- Added deterministic unit coverage for capacity eviction, expired-bucket sweeping and invalid configuration.
- Important deployment boundary: this remains a per-process limiter. The cap protects process memory; it does not provide shared counters or cross-instance abuse protection. A shared atomic store is still required before multi-instance production.



## Conflicting payment capture replay protection — 2 December 2026
- Checkout/webhook capture processing now distinguishes an idempotent replay of the same Razorpay payment ID from a different payment ID delivered for an order already marked captured/refunded.
- Same-payment webhook retries remain safe no-ops. A second/different payment ID (including legacy captured rows without a stored gateway payment ID) is rejected and left as an unprocessed webhook exception for admin review instead of being silently acknowledged as an ordinary duplicate.
- Added unit tests for same-ID replays, conflicting IDs, legacy records and uncaptured payments.
- This flags a possible duplicate customer charge; it does not automatically issue a refund. Support/admin must verify the second gateway payment and resolve it through the approved refund process.


### Stale refund exception queue (Dec 2, 2026)
- Added a read-only admin queue for refund reservations that remain PENDING or PROCESSING for more than 15 minutes.
- Highlights old reservations with no linked Razorpay refund ID as NEEDS_REVIEW; those may represent a gateway request that succeeded while the Climento database update failed.
- Shows booking reference, amount, internal payment/refund references, gateway refund reference when available, reason and last update time. No bank details, gateway secrets or raw webhook payloads are exposed.
- The queue is an operational warning only. It does not retry, cancel, create a second refund or assert that money moved. Admin must verify the Razorpay dashboard before any manual recovery.


### Refund decision audit durability (Dec 2, 2026)
- Admin refund reservation now writes a `payment.refund.reserved` audit event in the same database transaction as the PENDING refund record.
- The actor, payment/refund references, reserved amount and admin reason are retained even if the subsequent Razorpay API request times out or its response cannot be persisted.
- Existing post-gateway audit event remains the separate record of the gateway refund reference after Climento receives and stores it.
- This records the decision and reservation; it is not proof that Razorpay accepted or completed the refund.

### Capture concurrency recheck (Dec 2, 2026)
- Capture processing now locks the booking first and the payment row second, then reloads the payment status and registered Razorpay payment ID inside the transaction before deciding whether a delivery is a replay or a conflict.
- This closes the stale-read race where checkout verification and a webhook could concurrently process the same order with different gateway payment IDs; the second delivery now becomes a manual-review exception instead of being silently acknowledged.
- The booking lock also serializes outstanding-balance validation, while the payment lock protects replay identity and capture state. An unexpected failed conditional update now raises an exception rather than being reported as an ordinary duplicate.

### Authorization-attempt identity handling (Dec 2, 2026)
- Checkout verification no longer stores a Razorpay payment ID as the canonical gateway payment ID merely because an attempt is AUTHORIZED. The canonical ID is bound when Razorpay confirms capture.
- Razorpay orders can have more than one payment attempt; an earlier authorized attempt must not make a later genuinely captured attempt look like a conflicting duplicate. Capture replay protection remains strict after capture, when the payment ID is authoritative.
- Authorization verification now re-reads the persisted payment state after its conditional update. If a capture webhook wins the race, the customer receives the actual CAPTURED/settled state instead of a stale AUTHORIZED response; incompatible state changes return a refresh/review message.


### Razorpay webhook event identity protection (Dec 2, 2026)
- A previously stored Razorpay event ID is now bound to its original event type and canonical JSON payload. Redeliveries with reordered JSON object keys remain equivalent; a reused event ID with changed event type or payment/refund content is rejected for manual review.
- The identity check runs before the already-processed fast path and after a concurrent-insert race, so a conflicting replay cannot be silently acknowledged merely because the original event was completed.
- Added unit tests for exact redelivery, key-order normalization, changed event type and changed payload. This does not replace Razorpay signature verification; the route still verifies the raw-body signature before calling the event processor.

### Webhook in-flight duplicate retry safety (Dec 2, 2026)
- A duplicate delivery that cannot acquire an active processing lease is no longer acknowledged with HTTP 200 while the original event remains unfinished.
- The processor re-reads the event: it acknowledges only if the other worker has already persisted `processedAt`; otherwise it raises a retryable error so the webhook route returns HTTP 500 and Razorpay can retry after the lease owner finishes or its lease expires.
- Added unit coverage for claimed, already-completed and still-in-flight outcomes. This avoids losing the only retry after a worker crash during an active lease.

### Refund webhook payment binding (Dec 2, 2026)
- Refund webhook processing now requires the gateway refund entity to include the exact linked Razorpay payment ID, INR currency and integer-paise amount reserved in Climento.
- The processor compares those values against the locked refund and its linked payment before changing refund/payment/booking state or posting the refund ledger movement. Missing or mismatched fields remain an unprocessed admin exception rather than being accepted as a successful refund.
- Added unit tests for exact matches, wrong payment IDs, missing currency/amount, non-INR currency and amount mismatches.

### Required identifiers for supported webhook events (Dec 2, 2026)
- Supported payment and refund webhook types no longer get marked processed when their nested gateway entity or required order/payment/refund identifiers are missing.
- Missing identifiers raise a processing exception and preserve the event for retry/admin investigation instead of silently converting a malformed event into a successful no-op.

### Payment-attempt failure isolation (Dec 2, 2026)
- A Razorpay `payment.failed` webhook now records the signed event without changing the Climento payment-order state.
- A failed gateway attempt is not proof that the Razorpay order is terminal: another attempt may be authorized or the customer may retry the same order. Previously the event could overwrite AUTHORIZED with FAILED and cause a valid checkout verification to report a stale/incompatible state.
- Capture remains the authoritative event that binds the canonical payment ID and moves the local payment order to CAPTURED. The failed-attempt event remains available in the webhook event log for support investigation.

### Failed-order cancellation safety (Dec 2, 2026)
- Customer cancellation's initial and post-lock payment checks now also treat legacy `FAILED` payment-order rows as active exceptions. A failed attempt does not necessarily close its Razorpay order, and older records may still be retryable; cancellation therefore fails closed until support verifies the gateway state.
- Checkout authorization verification can restore a legacy FAILED order to AUTHORIZED when Razorpay confirms a currently authorized attempt. Capture continues to accept the legacy FAILED state and moves it to CAPTURED only after gateway confirmation.


### Processed Razorpay webhook audit history (Dec 2, 2026)
- Added a read-only admin history of the latest 50 successfully processed Razorpay webhook events alongside the existing unprocessed-delivery monitor.
- The history makes attempt-level events such as `payment.failed` visible after successful acknowledgement, without exposing raw payloads, signatures, customer payment credentials or gateway secrets.
- This is an event-delivery audit trail, not proof of settlement or bank transfer; capture/refund financial state remains grounded in the payment records and ledger reconciliation.


### Financial operations queue database indexes (Dec 2, 2026)
- Added composite indexes for payment status/reconciliation ordering, webhook processed-vs-pending queues ordered by receipt time, and stale refund queues ordered by last update.
- These indexes support the protected admin operations screens as event/payment/refund history grows; they do not change financial state or gateway behavior.


### Dispute SLA visibility (Dec 2, 2026)
- Added a deterministic dispute-attention classifier: active disputes under 24 hours are on track, 24–71 hours need attention, and 72+ hours are urgent; resolved/closed disputes are never flagged overdue.
- Admin dispute inbox now shows active, overdue and urgent counts plus per-dispute age/attention labels.
- Added unit coverage for all SLA bands, resolved disputes and future timestamps.
- SLA labels are operational prioritization only; they do not automatically resolve disputes, change booking/payment state or initiate refunds.
- Administrative dispute decisions now notify both the customer who opened the dispute and the provider account or agency owner, using role-appropriate dashboard links. Notifications are created in the same database transaction as the decision and audit record.
- Admin dispute inbox now sorts cases by operational urgency (72h+ urgent first, then 24h+ overdue, then on-track, with resolved cases last); oldest cases appear first within each band. Sorting is deterministic and covered by unit tests.
- Playwright smoke coverage now checks that `/api/health/live` returns HTTP 200 independently of database readiness and includes private no-store and nosniff response headers.
- Dispute-opened, dispute-reply and admin-decision notifications now include the currently assigned agency team member as well as the agency owner/provider and customer where applicable, so the person handling the event is not missed.

### Booking payment-state fail-closed checks (2 Dec 2026)
- Centralized the payment states that require manual financial review before a booking can be cancelled or rescheduled. The shared set includes pending/authorized/failed attempts, captured and partially refunded payments, and fully refunded payment history; only explicitly cancelled gateway orders are excluded.
- Customer cancellation and both sides of the reschedule workflow now use the same state set, including a fresh post-lock check where applicable. This closes the prior inconsistency where a legacy FAILED payment attempt could block cancellation but still permit a reschedule.
- Replaced floating-point Number conversions for recorded booking payments with the existing exact paise parser, and added unit tests for zero, one-paisa and larger decimal amounts.
- This intentionally fails closed: a payment record requiring review sends the customer to support rather than changing booking dates or availability while gateway/refund state may be ambiguous.

### Durable gateway refund outcome audit (2 Dec 2026)
- Signed Razorpay `refund.processed` and `refund.failed` webhook transitions now write a system audit-log record in the same database transaction as the refund status update.
- Audit metadata is limited to the internal refund/payment/booking IDs, gateway refund ID, amount, event type and event ID. Raw webhook payloads and signatures are never copied into the audit record.
- Duplicate terminal webhook deliveries remain idempotent: if the refund is already PROCESSED or FAILED, the handler exits without creating a second outcome record.
- A processed refund continues to post the existing double-entry ledger movement; a failed refund gets an explicit audit trail without creating a financial ledger movement.

### Payout eligibility requires completion-ledger reconciliation (2 Dec 2026)
- The admin payout review now verifies the exact `BOOKING_COMPLETION` double-entry allocation before marking an accrued partner amount ready for review.
- It checks the debit to `BOOKING_FUNDS_PAYABLE`, the platform commission credit, and the service-partner payable credit against the booking total and commission snapshot. Zero-value sides are correctly omitted, as in the posting logic.
- Missing, mismatched, duplicate, or structurally inconsistent completion ledger source records fail closed and are shown as needing review. The commission base must also equal the booking total. The same read model powers the admin payout CSV export.
- Added unit tests for a valid allocation, missing/duplicate/mismatched entries, and the payout-readiness gate. This remains a read-only safeguard; it does not initiate or represent a bank transfer.

### Consolidated Razorpay and booking-finance hardening (2 Dec 2026)
- Checkout now validates the Razorpay order response before linking it to a booking payment: non-empty gateway order ID, exact expected integer-paise amount, INR currency and `created` state.
- Admin refund requests validate the Razorpay response against the exact captured payment ID and reserved integer-paise amount, and accept only a gateway refund in `pending` or `processed` state before storing its gateway reference. A mismatch remains a manual-review exception rather than linking an unrelated refund.
- Signed payment/refund webhooks now require the event name to agree with the entity status (`payment.captured`/captured, `payment.failed`/failed, `refund.processed`/processed, `refund.failed`/failed). Checkout verification rejects oversized identifiers and malformed signatures before HMAC verification.
- Refund accounting now rejects any processed refund total above the captured payment amount and marks a payment fully refunded only on exact equality. Booking-level refund completion likewise requires exact equality, not an over-refund comparison.
- Payout net-capture calculations include fully refunded payment rows as well as captured and partially refunded rows, so a fully refunded payment cannot disappear from the calculation.
- Added unit tests for gateway response contracts, webhook event/entity consistency, and over-refund protection. Existing capture/refund ledger, payout allocation, replay, webhook retry, and reconciliation tests remain part of the suite.
- This is still a Razorpay merchant checkout plus internal ledger/review workflow. It is not escrow, split settlement or a live partner bank-transfer integration; actual payout execution remains gated on an approved marketplace payout rail and operational/legal onboarding.

### Marketplace end-to-end release gate (2 Dec 2026)
- Added browser-level coverage for the public homepage, professional/agency discovery pages, legal policy pages, labelled search filters, login controls, anonymous dashboard redirects, robots exclusions and sitemap privacy boundaries.
- The same browser scenarios run in desktop Chromium and Pixel 7 mobile emulation, checking the responsive application surface without requiring seeded customer/provider accounts or live payment credentials.
- CI now installs Playwright Chromium and runs the end-to-end suite after the production build, in addition to Prisma migration, TypeScript, ESLint and unit-test checks. CI timeout is raised to accommodate browser dependencies and the full release gate.
- These are smoke/integration checks for public and anonymous access paths. Authenticated booking/payment lifecycle tests with isolated test accounts and gateway simulation remain a separate next-stage test suite; no live money movement is used in CI.


### Private-workspace browser access release gate (3 Dec 2026)
- Expanded desktop and mobile Playwright coverage across customer, provider, agency, admin, account, notification, booking-message and support route prefixes.
- Each anonymous private-route request must return a redirect to login with a non-cacheable response and nonce-based CSP; a customer deep-link check verifies the intended destination is retained.
- These checks validate the unauthenticated boundary only. They do not replace database-backed role/tenant authorization tests for authenticated users, which must continue to be enforced in server pages, server actions and service functions.


### Booking calendar and authorization regression gate (3 Dec 2026)
- Added exhaustive booking-calendar invariant tests ensuring only ACCEPTED, CONFIRMED and IN_PROGRESS reserve a provider/agency time slot, and terminal states cannot transition back into an active workflow.
- Expanded permission regression coverage for super-admin-only financial/settings controls, staff-route isolation from marketplace roles, and least-privilege defaults for photographer, videographer and editor agency roles.
- Extended desktop/mobile public-route browser checks to verify COOP, Origin-Agent-Cluster and legacy download hardening headers alongside the existing baseline headers.
- These checks protect pure domain policy and public response headers. They do not substitute for authenticated database-backed tenant isolation, concurrent booking race tests, or live gateway verification.

### Booking acceptance concurrency and ledger duplicate-source hardening (3 Dec 2026)
- Provider booking acceptance now locks the owning Provider row before reading/locking availability and booking rows. This serializes all acceptance attempts for that provider, including overlapping calendar slots represented by different Availability records, so concurrent transactions cannot both pass a stale overlap check.
- Payment ledger reconciliation now groups entries by immutable source reference and explicitly reports duplicate capture/refund source postings rather than silently overwriting duplicates in a Map.
- Added regression tests for duplicate capture sources, duplicate refund sources and incorrect refund ledger direction/account movements.
- These controls strengthen transactional booking integrity and internal accounting diagnostics. They do not authorize live partner transfers or replace gateway-to-bank settlement reconciliation.


### Booking paid-balance refund reconciliation (3 Dec 2026)
- A signed, validated Razorpay refund.processed webhook now decrements Booking.amountPaid by the exact refund amount in the same database transaction as refund status, Payment.amountRefunded and the immutable refund ledger posting.
- The booking aggregate is locked and checked against the refund amount; underflow or inconsistent balances abort the entire transaction for manual review. Duplicate/failed webhook deliveries do not decrement the balance again.
- Added exact integer-paise helper tests for valid, full, zero, negative and over-refund cases.
- This keeps booking due-balance calculations aligned with net captured funds. It does not itself decide a cancellation policy or issue a refund without an authorized admin reservation and a confirmed gateway event.

- Follow-up: confirmed bookings whose deposit was reduced by a verified refund can now pay the exact remaining deposit shortfall before the balance is offered; regression coverage added.


### Confirmed-booking deposit top-up UI
- Customer booking details now exposes the deposit checkout for both ACCEPTED bookings and CONFIRMED bookings whose net paid amount has fallen below the deposit after a verified refund.
- The server remains authoritative: payment order creation recalculates the exact due amount under the booking lock, and capture revalidates the current booking balance before recording funds.

- Booking checkout creation now refuses new deposit/balance orders while any booking refund is PENDING or PROCESSING; this prevents charging against a paid balance whose final net amount has not yet been reconciled by a signed gateway outcome.

- Customer booking details now lists each refund beneath its original payment, including amount, reason, date and current gateway-backed status, so pending/failed/processed refund states are visible to the customer.


### Admin partial-refund controls (3 Dec 2026)
- Admins can now request an exact partial refund amount instead of being forced to refund the entire remaining captured payment.
- The server parses INR as integer paise, locks Booking then Payment, subtracts already-processed refunds and active reservations, and rejects zero, invalid, or over-reserved amounts before creating a durable audit reservation.
- The exact reserved amount is sent to Razorpay; the existing response-contract validation and signed webhook remain authoritative for processing and booking/ledger updates. The UI defaults to the remaining refundable amount but allows a smaller amount.
- This does not create an automatic customer cancellation refund or bypass admin approval; a timeout remains a manual-review exception and must not be retried blindly.
## Booking fraud and off-platform safety v1
- Booking requests now block self-booking, duplicate overlapping requests by the same customer to the same professional, and bursts of eight or more unresolved pending requests within 24 hours. Block decisions are written to the immutable audit log.
- Booking chat now blocks Indian mobile numbers, email addresses, UPI-style IDs and common direct-payment solicitation phrases. Block attempts are recorded for admin review; legitimate booking discussion and payment remain on-platform.
- Checkout is paused while a booking has an active dispute, and five or more failed checkout attempts within one hour trigger a booking-level cooldown and audit event.
- Added /admin/fraud, a protected read-only fraud and safety signal inbox linked from the admin dashboard. It displays actor, event, timestamp and recorded signal metadata.
- These are heuristic v1 controls, not a guarantee that all collusion or contact-sharing can be detected. Detection patterns need ongoing tuning and review. No automated account suspension is performed.
- Local typecheck, lint, unit tests and production build have not been run for these changes.

### RazorpayX transfer initiation and webhook reconciliation
- Added a server-only RazorpayX payout client using the settlement account number, verified fund-account ID, INR paise amount, IMPS mode, and a stable payout-ID idempotency key.
- Admin payout controls now expose a separate explicit transfer action only for reserved payouts with a verified RazorpayX fund account. A maker-checker rule records the reserving administrator and requires a different administrator to initiate the transfer. Before calling the gateway, the service locks the payout and each booking, verifies completed status, blocks active disputes/pending refunds, and confirms the exact sum of booking-level payout allocations.
- Network timeouts leave the reservation in PROCESSING without inventing a failure. A retry reuses the same idempotency key; if the gateway response cannot be matched to the reserved amount/currency/destination, the payout is placed ON_HOLD for manual reconciliation.
- Signed Razorpay webhook processing now routes payout events through an idempotent reconciliation service. It matches gateway payout ID, exact INR amount, currency and fund-account ID before changing status; records audit metadata and partner notifications; and allows a reversal after PAID to move the payout to ON_HOLD.
- Configuration: `RAZORPAYX_ACCOUNT_NUMBER` is optional at app boot and required only when an administrator initiates a live payout. Razorpay credentials and a webhook secret must be configured server-side, and RazorpayX requires the server egress IP to be allowlisted. Fund-account creation/verification and live gateway credentials still need to be provisioned and validated in the RazorpayX account before real transfers can work.


### Partner payout bank onboarding
- Added provider and agency-owner bank account registration from the earnings workspace. Database uniqueness constraints enforce one payout destination per provider/agency and prevent concurrent duplicate submissions. The server validates account number confirmation, IFSC format, verified mobile ownership and tenant ownership before creating a RazorpayX contact and bank fund account.
- Full bank account number is sent directly to RazorpayX and is not stored in Climento. Climento stores only the gateway contact/fund-account references, holder name, IFSC and masked last four digits; fund account IDs are unique in the database.
- New destinations remain unverified and cannot be selected for payout until an administrator checks the exact RazorpayX fund-account record and matching partner bank details, then confirms the review in the admin console. The approval is audit-logged. Account changes are intentionally locked after first submission to prevent silent destination swaps; support-assisted replacement is the next workflow.


### Payout receipts and bank reconciliation references
- Persist the RazorpayX UTR on the payout record when returned by a signed payout webhook or synchronous payout response. Keep the gateway payout ID and UTR visible in provider/agency payout history for bank-side follow-up.
- Partner earnings pages distinguish accrued accounting balances from actual processed payouts and display the gateway reference, UTR and failure reason when available.
- The UTR is a reconciliation reference, not independent proof of a bank credit; the gateway's signed status event remains the source for Climento payout status.


### Payout operational visibility
- Provider and agency earnings pages now show RazorpayX payout IDs, bank UTRs and failure reasons when available. Admin payout history shows the same references for finance follow-up.
- UTR values are persisted from both the synchronous RazorpayX payout response and signed payout webhooks. A UTR is a bank reconciliation reference, not standalone proof of credit; signed gateway status remains authoritative in Climento.
- Live operation still depends on RazorpayX account activation, approved credentials, webhook configuration and manual bank statement reconciliation procedures.


### Bank destination rejection and correction loop
- Admins can reject a pending RazorpayX bank destination with a mandatory, recorded reason. The partner receives an in-app notification with a direct earnings-page link so corrected details can be submitted.
- Rejection deletes only an unverified destination that has no payout records attached. If the destination is already linked to any payout, the operation fails closed and requires manual financial reconciliation; no payout history is deleted.
- Rejection and notification are committed in one database transaction and the audit record retains the masked destination, gateway fund-account reference, owner and reason. No full bank account number is stored by Climento.


### Customer-side professional comparison
- Added a side-by-side comparison page for up to four active, verified professionals, with rating, starting price, experience, base location, published services, service coverage and portfolio count.
- Added a Compare entry point to marketplace professional cards. Comparison is read-only and uses public verified profile data; booking still happens through each professional's Climento profile and booking flow.
- Customers can add up to four profile slugs to the comparison URL; unverified, inactive or unavailable profiles are never exposed by the comparison query.


### Customer booking payment receipts
- Added an ownership-protected receipt view for each customer's own booking. It summarizes the saved booking price, add-ons, discounts, tax amount, captured payment transactions, processed refunds and net paid amount using the database's recorded values.
- Added a browser print / Save as PDF action and a receipt link on booking details only when a successful payment exists. The receipt explicitly identifies itself as a booking payment receipt, not a GST tax invoice, to avoid misrepresenting the document's legal status.


### Booking calendar export and public profile SEO
- Added an authenticated iCalendar download for a customer's own booking. The route checks session role and booking ownership, excludes cancelled/rejected bookings, escapes event text, emits UTC timestamps and marks pending requests as tentative rather than confirmed.
- Added an Add event to calendar link to upcoming active customer bookings so users can import the event into Google Calendar, Apple Calendar, Outlook or other .ics-compatible apps.
- Added Schema.org ProfessionalService structured data to verified public professional profiles, including published profile description, service areas, price range when available and aggregate rating only when published reviews exist. Private dashboards and unverified profiles are not included.


### Partner earnings CSV exports (3 Dec 2026)
- Added authenticated professional and agency earnings CSV downloads, each scoped to the signed-in provider or the agency workspace membership permissions.
- Exports include booking reference, event/allocation dates, booking value, saved commission rate and amount, partner net, commission state, payout state, gateway payout reference and bank UTR. They are capped at the latest 5,000 records and do not expose customer contact details or raw bank information.
- CSV cells are quoted and spreadsheet formula-leading characters are neutralized; responses are private/no-store and served as UTF-8 CSV attachments.
- Added export entry points to both earnings workspaces. These are financial-history exports, not tax invoices or proof of bank settlement.


### Admin promotion campaigns (3 Dec 2026)
- Added /admin/promotions for ADMIN and SUPER_ADMIN accounts.
- Administrators can create unique promotion codes with percentage or fixed INR discounts, optional minimum booking amount, maximum percentage-discount cap, start/end dates and total usage limits.
- Campaigns can be paused or reactivated; activation changes and creation are written to the audit log.
- The management page is connected to the existing Promotion database model. This adds campaign administration; checkout redemption and discount accounting must be verified separately before claiming that promotion codes can be used by customers.

- Added `/admin/content` with Markdown page editing, draft/published status, slug uniqueness, SEO title/description fields and audit events. This is the CMS authoring interface; a public renderer and connection to existing legal/help routes remain separate work.


### Booking promotions and published CMS rendering (3 Dec 2026)
- Connected promotion codes to both provider and agency booking requests. Codes are normalized and validated against campaign status, date window, minimum booking amount, discount cap and usage limit.
- Campaign usage is reserved atomically in the same database transaction that creates the booking, preventing concurrent requests from exceeding a finite usage limit. The booking snapshots original subtotal, discount, net total, reduced deposit and commission based on the discounted total.
- Added optional promotion-code fields to both booking forms. The server remains authoritative; changing browser values cannot alter the discount calculation.
- Added the public `/pages/[slug]` renderer for published CMS pages with SEO metadata. Draft pages remain private and return not found. Markdown rendering supports headings, paragraphs, lists, bold and inline code without rendering raw HTML.

## Latest development batch — 3 December 2026

- Booking chat now exposes participant read receipts for the latest message sent by the signed-in participant. Read status is derived from each authorised conversation participant's persisted `lastReadAt` cursor; it does not expose messages or read state outside the booking conversation.
- Booking chat navigation now returns customers to their own booking detail and professionals/agency members to the relevant booking inbox.
- Saved professional cards' comparison action markup was repaired so literal escaped newline characters are not rendered into the page.
- Added unit coverage for message read-cursor boundaries (later, equal, earlier and missing cursor).
- This is not realtime delivery: read receipts refresh when the conversation page is refreshed or revisited. Attachments, realtime sockets and external SMS/WhatsApp delivery remain separate work.


### Consolidated dashboard and marketplace operations batch (3 Dec 2026)
- Provider and agency dashboards now include database-backed completed-booking activity for the last 30 days and lifetime cancelled-booking counts, alongside their existing service, portfolio, team and booking overview.
- The admin landing page now shows live counts for customers, professionals, agencies, bookings, pending requests, open disputes, open support tickets and pending verification, using the existing read-only operations metrics service.
- Added a direct Help & Support link to the public footer.
- The 30-day completion metric uses the booking record's updatedAt timestamp; it is an operational activity count, not an earnings or payout figure. No payment, subscription, SMS/WhatsApp or external settlement credentials are fabricated by this UI work.


### Admin featured listings and subscription plan catalogue (3 Dec 2026)
- Added a protected featured-listings workspace for active, verified professionals and agencies. Administrators can feature/unfeature each listing; each mutation is audit logged and marketplace discovery is revalidated.
- Added a protected subscription-plan catalogue with create, activate and pause controls, monthly/yearly INR prices, optional commission override and JSON feature lists. Plan creation and state changes are audit logged.
- This is catalogue administration only. It does not start subscriptions, charge partners, alter existing booking commission snapshots or claim a live recurring-billing integration. Payment-provider subscription checkout and webhook lifecycle remain separate activation work.


### Admin account management (3 Dec 2026)
- Added a searchable user-management workspace for customer and professional accounts, including identity, business profile, status, join date and last-login information.
- Administrators can suspend eligible non-admin accounts or reactivate suspended accounts with a mandatory reason recorded in the audit log.
- Suspending an account revokes its existing server-side sessions. Privileged administrator accounts and deleted accounts are excluded from this workflow.
- Account status changes do not delete customer data, bookings, payment records or financial history.


## 2026-12-03 — Customer agency shortlists
- Extended customer favourites to support verified agencies as well as individual providers.
- Added customer-safe save/remove actions with ownership checks, rate limiting, and route revalidation.
- Added saved agencies to the customer shortlist page, including location, rating, starting price and profile links.
- Added save/remove controls to verified agency profiles; signed-out visitors are directed to sign in before saving.


## 2026-12-03 — Provider and agency booking analytics
- Added a six-month monthly booking activity query for each authenticated provider and agency workspace.
- Added dashboard visualizations comparing booking requests with completed bookings, including empty months.
- The trend is based on request creation month and is scoped to the signed-in provider or their authorized agency.


### Notification inbox maintenance (3 Dec 2026)
- Added a Clear read action to the signed-in user's notification inbox.
- The server deletes only rows owned by the current user where readAt is already set; unread items are never included. The action uses the same account rate limit and revalidates the inbox.
- Booking chat's send control now disables during an in-flight server action and shows a Sending state to reduce accidental duplicate submissions.


## Shared multi-instance rate limiting — adapter added

- Added an atomic Upstash Redis REST/Lua fixed-window limiter in `src/lib/shared-rate-limit.ts`.
- Added server-side environment validation and `.env.example` entries for `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
- The shared adapter fails closed if Redis is missing or unavailable; it does not pretend an in-memory per-instance counter is globally shared.
- Production authentication actions now await the shared limiter for login IP/email, registration, password reset, verification email and account mutations. Redis keys use SHA-256 digests of identifiers. Development without Redis retains the bounded memory limiter; production fails closed with a generic temporary-unavailability response if Redis is missing or down.
- **Source audit:** all current feature `actions.ts` modules now call the shared limiter. A regression test scans feature action modules and fails if a synchronous `enforceRateLimit` call is reintroduced. API route-by-route coverage and production Redis credentials/monitoring still require deployment-stage verification; never commit credentials.
- Invoice lifecycle: a fully captured booking now creates one transactionally idempotent invoice draft; admins can review drafts at `/admin/invoices`, and customers can see draft status on their booking receipt. Drafts remain explicitly non-tax documents pending billing/GST review and formal issuance.
- Additional endpoint hardening: customer calendar exports are account-rate-limited, and public location autocomplete now uses the shared rate limiter with 429 retry guidance and fail-closed behavior when shared infrastructure is unavailable.


### Booking chat, dispute and support integrity hardening (3 Dec 2026)
- Booking participants can edit or soft-delete their own chat messages within 15 minutes. The conversation retains deleted-message tombstones, and edit/delete actions are audit logged.
- Message mutations recheck current booking conversation access inside the transaction and fail closed if shared rate-limit infrastructure is unavailable.
- Off-platform contact/payment signals are blocked and audit logged in dispute opening descriptions, dispute replies, support ticket creation and support replies.
- Support replies and admin status/priority changes serialize on the ticket row to prevent reply/close races. Admin status and priority changes are audit logged and notify the requester.
- Added admin priority controls (Low, Normal, High, Urgent), and urgent/high priority tickets are surfaced more prominently in the support inbox.
- These controls reduce common abuse paths but cannot guarantee that users will never exchange contact details through images, obfuscated text or external channels. Human review and operational dispute handling remain necessary.


### Support operations completion pass (3 Dec 2026)
- Added private staff-only notes to support conversations. The server derives staff privileges from the authenticated role; customer-supplied form values cannot grant internal-note access.
- Internal notes are excluded from customer conversation queries and customer-facing message counts, do not change ticket status, and do not notify the requester.
- Staff can distinguish internal notes in the admin conversation; the note action is included in the support audit trail.
- Notification delivery recovery now uses a dedicated processing timestamp, so old queued records are not incorrectly marked stale merely because they were created long ago. Provider exceptions are isolated per delivery.


### Paid commercial booking invoice issuance (3 Dec 2026)
- Added a protected admin issuance action for fully paid booking invoice drafts. It locks the booking and invoice, verifies recorded paid amount against booking total and captured gateway payments, and refuses issuance if any refund exists or tax has been recorded without qualified review.
- Successful issuance assigns a final invoice number, records issued/paid timestamps, writes an immutable audit event and notifies the customer.
- Customers can view and print their issued invoice from an ownership-protected route. The document is explicitly a commercial booking invoice and not a GST tax invoice; no GST compliance claim is made.
- Invoice issuance remains a manual finance action. Billing identity/GST review and a qualified accounting/legal review are still required before any GST document workflow is enabled.

- Customers can now enter and update their billing name, postal address and optional GSTIN on their own unpaid invoice draft. The server enforces ownership, draft-only edits, input bounds and an audit event; issuance requires a saved billing name and address.


### Subscription expiry and scheduled cancellation integrity (3 Dec 2026)
- Hardened the protected subscription-expiry cron with PostgreSQL row claims using `FOR UPDATE SKIP LOCKED`; overlapping scheduler runs cannot process the same subscription or emit duplicate expiry notifications.
- Subscriptions marked `cancelAtPeriodEnd` now expire at the end of their paid period with a distinct audit action and customer-facing message; ordinary expiry is recorded separately.
- The status transition, audit event and in-app notification/email queue insertion are committed in one transaction for the owning professional or agency owner.
- The endpoint remains maintenance-only: it does not charge, auto-renew, create gateway subscriptions or extend billing periods. A verified gateway renewal event must be implemented before recurring billing can be enabled.


### Admin subscription operations workspace (4 Dec 2026)
- Added protected `/admin/subscriptions` with subscription status totals, scheduled end-of-period cancellation visibility, plan and partner details, billing-period dates and gateway subscription references.
- The workspace is read-only by design: it does not create charges, extend billing periods, or manually mark subscriptions paid. The admin plan catalogue remains separately available at `/admin/plans`.
- The view is capped to the latest 200 records; summary status totals are calculated across all subscription records.

### Automated dispute evidence orphan cleanup — 4 Dec 2026
- Added a CRON_SECRET-protected POST endpoint at `/api/cron/dispute-evidence/cleanup` for Cloudinary authenticated dispute assets.
- Cleanup considers only assets under `climento/disputes/`, requires authenticated delivery type, and waits at least 24 hours before considering an asset orphaned.
- Before deletion, the job checks every candidate against persisted `DisputeEvidence.storageKey` references. Referenced and recent assets are retained; Cloudinary list failures stop the cleanup safely.
- Deletes use signed Cloudinary destroy requests and each completed run writes an audit event. The endpoint is intentionally inactive until Cloudinary and CRON_SECRET credentials are configured and an operator schedules it.
- Added unit coverage for grace-period, referenced-asset, private-delivery and signature behavior. Real Cloudinary deletion still requires sandbox credentials and should be verified against a dedicated test folder before production scheduling.


### Protected worker endpoint browser regression coverage — 4 Dec 2026
- Extended desktop and mobile Playwright coverage to POST both the notification email dispatcher and dispute-evidence orphan cleanup endpoint without credentials.
- Both endpoints must return HTTP 401, a no-store response and the generic Unauthorized payload. This guards against accidentally exposing scheduled worker operations as public APIs.
- This test covers the unauthenticated boundary only; authenticated dispatch and Cloudinary cleanup still require configured secrets and provider sandbox credentials.


### Agency invitation browser security coverage — 4 Dec 2026
- Added desktop and mobile browser coverage for malformed and unknown agency invitation tokens.
- Malformed tokens must resolve to 404 before invitation lookup; well-formed but unknown tokens show only the generic unavailable state and never expose an accept control.
- Authenticated invitation acceptance and registration still require seeded account fixtures and full invitation lifecycle browser coverage.

### Paid cancellation support detail workflow — 4 Dec 2026
- Support ticket detail pages now identify paid cancellation reviews consistently and display the customer-facing subject without the internal routing prefix.
- Both customers and staff see an explicit explanation that submitting a request does not cancel the booking or issue a refund. The page shows the current booking status; staff additionally see the required payment-ledger, gateway, dispute-hold and policy checks before a separately audited financial action.
- Removed a duplicated private-note label in the support conversation renderer. Internal notes remain visible only to staff under the existing server-side query boundary.
- This improves review visibility and operator guidance; it does not invent a cancellation/refund policy or automate a refund.

### Authenticated agency invitation browser coverage — 5 Dec 2026
- CI seeds isolated, disposable desktop/mobile invitation fixtures only when running against the `climento_ci` database; the fixture script refuses other environments.
- Playwright uses the seeded database-backed team-member session and accepts the invitation through the real server action on desktop and mobile.
- The browser test verifies the success state, disabled acceptance control and replay rejection after the invitation has been consumed.
- TypeScript, lint, unit tests, production build, clean-database migrations and desktop/mobile Playwright all pass on commit `9d65eed`; CodeQL also passes.


### Razorpay refund webhook edge-case regression coverage — 4 Dec 2026
- Expanded refund webhook matching tests to reject missing or mismatched linked payment IDs, non-INR stored payment currency, zero/negative/fractional/unsafe/non-finite paise amounts, and invalid expected reservation amounts.
- This is deterministic unit coverage for the existing exact-payment/exact-amount guard; it does not replace signed sandbox webhook delivery or live gateway reconciliation.


### Cookie-authenticated mutation API browser boundaries — 5 Dec 2026
- Desktop and mobile Playwright now cover the payment-order, payment-verification, dispute-evidence upload-signature and evidence-completion endpoints.
- Each endpoint must reject a cross-origin POST before attempting authentication, then reject an unauthenticated same-origin POST with HTTP 401 and a no-store response.
- Latest verification on commit `dab375f`: clean PostgreSQL migrations, Prisma validation/generation, TypeScript, ESLint, all unit tests, production build, seeded agency fixtures, desktop/mobile Playwright and CodeQL all pass.


### Marketplace operations and multi-channel notifications — 5 Dec 2026
- Added protected admin booking operations at `/admin/bookings`, with status/search filters, customer and partner identity, event schedule, payment/refund snapshots, pending reschedule requests, disputes/support counts and recent booking history. Booking state remains read-only here; paid cancellation/refund and disputed cases stay on audited support/finance paths.
- Added protected individual professional listing management at `/admin/providers`. Admins can deactivate/reactivate marketplace visibility with a mandatory reason and audit record; this does not delete bookings, financial records or suspend the user login.
- Added phone OTP verification using a one-time, 6-digit code bound to the account and exact E.164 phone value, a 10-minute expiry, one-time token consumption, rate limiting and an audit event. Changing the saved phone number clears its verification and disables SMS/WhatsApp preferences.
- Added explicit per-account opt-in for transactional SMS and WhatsApp. Only verified phone numbers with channel opt-in are queued; email still requires a verified email address.
- Extended the protected notification worker to dispatch email through Resend, SMS through Twilio and WhatsApp through Meta WhatsApp Business Cloud API approved templates. Delivery rows retain channel, attempt count, provider message ID and failure status; retry remains an audited admin action and uncertain sends are not automatically retried.
- Expanded the admin notification queue to show delivery state by channel. Added configuration entries for Twilio and WhatsApp Cloud API; no provider credentials are stored in source control.
- Added unit coverage for phone verification code validation and desktop/mobile unauthenticated access coverage for the new admin workspaces.
- External provider delivery is not claimed until Resend/Twilio/Meta credentials, approved WhatsApp template, sender registration/Indian DLT compliance and scheduled CRON_SECRET worker are configured and verified in provider sandboxes. Paid-booking cancellation/refund remains protected by manual support review until gateway refund execution is approved and end-to-end tested.


### Partner-side booking cancellation controls — 5 Dec 2026
- Added a provider and authorised agency-manager cancellation action for future accepted bookings that have no recorded or in-flight payment.
- The cancellation transaction serializes against the provider/agency calendar and booking rows, rechecks payment state after locks, releases the booked availability slot, releases reserved promotion usage, cancels pending reschedule requests, records booking history/audit metadata and notifies the customer.
- Agency members must still have active booking-management permission; read-only members cannot cancel.
- Paid or payment-in-progress bookings remain blocked from self-service cancellation and must go through support for gateway/refund reconciliation. This action does not initiate refunds.

### Admin workspace pagination — 5 Dec 2026
- Replaced the single-page 100-record cap in user management, professional management and booking operations with database-backed pagination (25 records per page).
- Added total matching-record counts, stable newest-first ordering with an ID tie-breaker, bounded page selection and Previous/Next navigation.
- Search terms and booking status filters are preserved while navigating pages; invalid or out-of-range page values are safely clamped.
- Admin lists now fetch only the requested page rather than loading up to 100 full records into each server render.
- Existing role guards, audit-logged account/listing actions and read-only booking-state boundary remain unchanged.
