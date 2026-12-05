# CLIMENTO production readiness and launch runbook

This document is the operational go/no-go checklist for deploying Climento. A green CI build is necessary but is not proof that live payments, email delivery, storage, legal compliance or partner payouts are ready.

## 1. Release gates

| Area | Required evidence before public launch | Current boundary |
| --- | --- | --- |
| Code quality | Prisma validation, clean-database migrations, TypeScript, ESLint, unit tests, production build and desktop/mobile Playwright CI all green | Automated in GitHub Actions; check the latest commit, not an older run |
| Authentication | Email verification, password reset, session expiry/revocation, secure cookie flags and production email delivery tested end-to-end | App flows exist; production sender/domain and full live delivery test remain |
| Authorization | Customer/provider/agency-member/agency-owner/admin/super-admin role tests, including cross-tenant ID tampering | Server-side guards and service checks exist; full authenticated adversarial E2E matrix remains |
| Marketplace data | LGD import, state/district coverage, provider service areas, package visibility, inactive/unverified provider exclusion and empty-state UX verified against production database | Seed/import and query logic exist; production data audit remains |
| Booking | Concurrent slot requests, provider accept/reject, agency assignment, start/complete, cancellation and reschedule race tests | Transactional controls and unit tests exist; isolated authenticated E2E workflow remains |
| Payments | Razorpay test-mode order/capture/refund/webhook replay, duplicate payment, amount/currency mismatch and external settlement reconciliation | Checkout/webhook safeguards and internal ledger reports exist; live gateway certification and bank reconciliation remain |
| Partner payouts | Approved marketplace payout product, partner KYC, verified destination, maker-checker approval, idempotent transfer, signed status webhooks and bank reconciliation | No live payout rail is enabled; admin screens are review-only |
| Uploads | Private storage for identity documents, file type/size validation, malware scanning, access control, retention/deletion policy and signed upload URLs | Portfolio media adapter exists; identity-document workflow remains gated |
| Email/notifications | Production sender domain, SPF/DKIM/DMARC, delivery/bounce monitoring and retry/dead-letter handling | Verified-account notification emails are queued transactionally and dispatched in bounded, concurrency-safe batches at POST /api/cron/notifications/dispatch using CRON_SECRET; SENT/FAILED/SKIPPED states are persisted; abandoned worker claims are moved to FAILED, and admins can inspect/retry eligible failed deliveries with audit logging. Production sender/domain verification, bounce monitoring, SMS/WhatsApp and push remain |
| Legal/support | Reviewed Terms, Privacy, cancellation/refund matrix, grievance officer/contact, business details, support escalation and tax/accounting review | Current policy pages are drafts; legal review is mandatory |
| Reliability | Shared rate limiter, DB backups/restore drill, error monitoring, uptime alerts, log redaction, incident runbooks and tested rollback | The audited authenticated mutation actions across authentication, bookings, agencies, providers, customer favourites, disputes, reviews, verification, admin operations, messaging, support, notifications and payment/portfolio APIs now use atomic Upstash Redis limits. Public read-only and infrastructure endpoints retain endpoint-specific controls. Final source audit and CI verification remain; Redis credentials/operations, monitoring, alerts and restore drill remain |
| UX/accessibility | Real mobile-device checks, keyboard navigation, form errors, contrast, image optimization, empty/loading/error states and Core Web Vitals | Browser smoke suite exists; manual accessibility/performance audit remains |

## 2. Safe deployment sequence

1. Confirm the exact branch and commit SHA intended for release.
2. Require all checks on that SHA to complete successfully, including the browser E2E job.
3. Back up the production database and confirm a recent restore drill.
4. Review migration SQL and deploy migrations as a separately monitored operation.
5. Configure production environment variables in the hosting provider; never commit secrets.
6. Verify HTTPS, secure cookies, canonical domain, CSP, security headers, storage permissions and email DNS.
7. Run smoke tests for homepage, discovery, login, registration, health/readiness, and private-route redirects.
8. Run Razorpay test-mode checkout/refund/webhook verification before enabling live credentials.
9. Enable customer/provider traffic gradually and monitor errors, payment exceptions, support volume and booking conversion.
10. Keep rollback instructions and a named incident owner available during release.

## 3. Financial safety rules

- A Razorpay merchant account receiving a payment is not escrow and does not create split settlement.
- The internal double-entry ledger records Climento's financial obligations; it is not evidence of a bank transfer.
- Never mark a partner payout PAID until the payout provider's signed confirmation and bank reconciliation support it.
- Do not retry an ambiguous refund or payout blindly. First verify the gateway/provider state and reconcile the internal reference.
- Keep payment amounts in integer paise for gateway comparisons; do not use floating-point arithmetic.
- Never expose gateway secrets, raw webhook signatures/payloads, full bank details or identity documents in client responses or logs.

## 4. Incident handling

### Payment or webhook exception
1. Preserve the internal payment, refund and webhook IDs.
2. Check the Razorpay dashboard/API for the authoritative gateway state.
3. Compare captured/refunded totals with the internal ledger.
4. Keep the exception open until the gateway and ledger agree.
5. Record the operator decision in the audit trail; do not silently edit ledger history.

### Suspected booking fraud or off-platform diversion
1. Preserve booking messages, booking history, payment references and support reports.
2. Restrict only the affected account/booking using the approved admin workflow.
3. Do not disclose another user's private information.
4. Escalate disputed money or service-delivery issues through the dispute process.
5. Keep reviews tied to completed bookings and investigate suspicious review patterns.

### Data/security incident
1. Revoke compromised sessions/credentials and rotate affected secrets.
2. Preserve relevant audit/security logs without copying secrets or personal documents into tickets.
3. Assess affected users and legal notification obligations with counsel.
4. Restore from a verified backup only after identifying the failure mode.
5. Document remediation and add a regression test before closing the incident.

## 5. Launch decision

Climento is **not production-financially-ready solely because CI is green**. Public discovery and booking workflows may be staged for controlled testing, but live payments, partner payouts, identity verification uploads and legal launch must remain gated until their specific evidence above is complete.


## 6. Booking and authorization regression evidence

The unit suite now explicitly verifies:
- The booking calendar hold set remains exactly ACCEPTED, CONFIRMED and IN_PROGRESS.
- Terminal booking states cannot transition back into the active workflow.
- Booking transition targets always reference declared statuses and never self-loop.
- ADMIN cannot access super-admin-only commission, settings, subscription or admin-management permissions.
- Customers, providers and agency roles cannot access staff payment/dispute controls.
- Photographer, videographer and editor agency defaults do not include booking assignment permission; coordinator defaults do.

The desktop/mobile browser suite also checks global COOP, Origin-Agent-Cluster and download hardening headers on public marketing/legal responses. These are regression checks, not a substitute for an authenticated cross-tenant adversarial test suite.

## 7. Additional booking/payment integrity controls

- Provider acceptance obtains a provider-level row lock before availability and booking locks. This serializes overlapping slots even when they are represented by separate calendar rows.
- Payment reconciliation groups ledger movements by `(sourceType, sourceId)` and flags duplicate immutable source references for capture or processed-refund records.
- Regression tests cover duplicate source references and refund movement account/direction mismatches.
- Production verification must still include parallel acceptance requests against overlapping but non-identical calendar rows, and gateway-to-bank settlement reconciliation using real merchant reports.


## 8. Refund-to-booking balance consistency

When Razorpay confirms a refund, the webhook transaction now reduces `Booking.amountPaid` by that exact amount alongside the Payment refund total and ledger reversal. The operation checks the locked booking balance and fails closed if the refund would underflow it. This is necessary because deposit/balance calculations use the booking aggregate. Validate this behavior in Razorpay test mode with partial, full, duplicate and concurrent refund webhooks before enabling live refunds.

- The payment plan permits an exact deposit top-up after a verified partial refund reduces `Booking.amountPaid` below the agreed deposit. Recheck this path in gateway test mode.


## 7. Shared rate-limit adapter (development addition)

- Added `src/lib/shared-rate-limit.ts`, an atomic fixed-window limiter using the Upstash Redis REST API and a Lua script. Increment and expiry happen in one Redis operation, so concurrent application instances share a counter.
- Added `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the environment schema and `.env.example`.
- The adapter fails closed when Redis is missing or unavailable; it never silently falls back to per-instance memory limits. Callers must catch store errors and return a safe service-unavailable response.
- This is an adapter, not yet a completed rollout: existing synchronous `createMemoryRateLimiter` call sites must be migrated to await `consumeSharedRateLimit`, with privacy-safe stable keys, route-specific limits and regression tests. Do not claim multi-instance rate limiting is active until that migration is complete.


## 8. Authentication limiter rollout

- Login IP, login email, registration, password reset, verification email, account mutation, booking creation, booking-scoped messaging, support, notification mutation and admin refund actions now await the shared limiter in production.
- Redis keys contain SHA-256 digests of normalized identifiers; raw email addresses, IP addresses and user IDs are not sent as Redis key material.
- Development without Redis keeps the existing bounded in-process limiter so local work remains possible.
- Production without Redis credentials, or with an unavailable Redis service, rejects the protected action with a generic temporary-unavailability message. It does not fall back to an instance-local counter.
- Other feature-specific rate-limit call sites may still use the legacy synchronous limiter and must be audited before production. This is not a claim that every application route is globally rate-limited.

### Recent engineering additions
- Full booking payment capture creates a single invoice draft in the same database transaction; admin review is available at `/admin/invoices`, and customers can view draft status on the payment receipt. Drafts are not GST tax invoices and must not be represented as issued tax documents.
- Authenticated calendar downloads and public location autocomplete are protected by the shared rate limiter. Location search returns explicit rate-limit and infrastructure-unavailable responses.


## 9. Messaging, dispute and support abuse controls (development addition)

- Booking-chat edit/delete operations are limited to the original sender and a 15-minute window; delete is a soft delete so the conversation timeline retains a tombstone. Mutations recheck booking access and are audit logged.
- Dispute descriptions/replies and support ticket descriptions/replies reject detected off-platform contact and direct-payment signals. Blocked attempts are audit logged where the audit store is available.
- Support reply and administrative status/priority changes lock the ticket row before checking state, preventing a concurrent close/reply race. Administrative changes are audit logged.
- Admin support triage now supports LOW/NORMAL/HIGH/URGENT priority, notifies the requester of changes and orders high-priority work first.
- These text filters are not a substitute for moderation: they cannot reliably detect phone numbers embedded in images, deliberate obfuscation or contact exchanged outside Climento. Do not market them as fraud-proof.
- Before production, add adversarial tests for Unicode/spacing obfuscation, concurrent ticket transitions, unauthorized cross-account access, and message retention/legal policy. No production deployment or live payment activation is implied.


## 9. Automated production environment preflight

Run `npm run check:production-env` against the production environment configuration before any release. The script validates the presence and basic shape of the production URL, PostgreSQL connection string, long session/cron secrets, Upstash Redis credentials, Resend sender configuration, selected payment gateway credentials and selected storage-provider credentials. It never prints secret values.

Optional provider groups (Twilio and WhatsApp) must be either fully configured or entirely absent. Missing RazorpayX credentials produce a warning only: partner payouts must remain disabled until the payout product, KYC, fund-account verification, sandbox lifecycle and bank reconciliation are independently approved.

A passing preflight is not a provider connectivity test and does not establish that merchant accounts, sender domains, WhatsApp templates, Indian DLT registration, Cloudinary permissions, Redis monitoring, legal documents or backup restoration are approved. Those require external account access and recorded operator evidence. Do not paste credentials into GitHub, source files, chat or commit history.

### Operator evidence to record outside the repository

- [ ] Razorpay test-mode order, capture, duplicate webhook, partial refund and full refund results.
- [ ] RazorpayX sandbox payout lifecycle, idempotency and bank statement reconciliation; keep payout initiation disabled until approved.
- [ ] Resend sender-domain DNS verification and delivered/bounced test messages.
- [ ] Twilio sender and Indian DLT registration evidence, plus OTP/SMS delivery tests.
- [ ] Meta WhatsApp Business account, approved template and successful opted-in test delivery.
- [ ] Cloudinary authenticated upload/download/delete test using disposable test assets.
- [ ] Upstash Redis production connectivity, rate-limit behavior, dashboards and alert routing.
- [ ] Scheduled CRON_SECRET worker execution and failure alerting.
- [ ] Encrypted off-host PostgreSQL backup and a successful isolated restore drill.
- [ ] Independent security review, accessibility/performance review, legal sign-off and named incident owner.

No production deployment, live charge, refund or payout is initiated by this preflight.


## 10. Private identity-document processing

Provider/agency verification documents are stored as authenticated Cloudinary assets under a request-scoped folder. Uploads are limited to PDF/JPG/PNG, 10 MB per file, five files and 30 MB total per request. The application does not expose public URLs. A document remains quarantined until the configured malware scanner returns an explicit clean result; inconclusive or unavailable scans are marked SCAN_FAILED and cannot be downloaded by reviewers or approved. Verification approval requires at least one clean document and rejects any attached document that is not clean.

Configure a private HTTPS malware-scanner adapter using `MALWARE_SCANNER_URL` and `MALWARE_SCANNER_TOKEN`. The adapter receives a multipart POST with field `file` and must return JSON with exactly one conclusive signal: `{ "clean": true, "engine": "ClamAV", "signature": null }` or `{ "infected": true, "engine": "ClamAV", "signature": "..." }`. The app fails closed when the scanner is missing, times out, returns non-2xx, or gives an inconclusive response. The adapter should run a maintained ClamAV engine/signature database, enforce request-size/time limits, avoid retaining document bytes, and emit its own health metrics.

Set `IDENTITY_DOCUMENT_RETENTION_DAYS` to a value from 30 to 3650 only after legal review. The decision date schedules `retentionUntil`; a daily authenticated POST to `/api/cron/verification-documents/retention` deletes expired authenticated Cloudinary raw/image assets and marks their database records deleted. Configure the scheduler to send `Authorization: Bearer <CRON_SECRET>`; alert on non-2xx, `failed > 0`, or `hasMore = true`. Do not schedule the job until the retention period is approved and the scanner/storage accounts are configured.

The repository contains the scanner adapter contract and fail-closed integration, not a hosted malware-scanning service. A production scanner endpoint, its credentials, approved retention duration, Cloudinary test and scheduled worker are external setup gates and are not represented as completed by CI.
