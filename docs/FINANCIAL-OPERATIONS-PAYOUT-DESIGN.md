# CLIMENTO Financial Operations — Payout Execution Design

Status: design baseline; payout execution is intentionally disabled until a regulated payout provider and production account are approved.

## Product rules

- All customer payments are collected through the platform's configured gateway. Never instruct customers to pay a provider directly for a platform booking.
- A completed booking may create an accrued partner payable and platform commission allocation, but an accrued liability is not a bank transfer and is not escrow.
- No payout may be initiated from a browser-supplied amount, bank account, provider ID, commission rate, or booking ID without server-side ownership and eligibility checks.
- Provider and agency partners join free at launch. Platform revenue is the commission snapshotted on each successful booking; subscriptions and paid promotion are out of scope for this workflow.
- Never store full bank account numbers, UPI PINs, card data, or gateway secrets in application tables or logs.

## Required payout state machine

`ELIGIBLE -> REVIEW_PENDING -> APPROVED -> PROCESSING -> PAID`

Exceptional states: `ON_HOLD`, `FAILED`, `REVERSED`, and `CANCELLED`.

- Eligibility is calculated from immutable booking allocation and ledger entries, net of captured refunds, reversals, disputes, prior payouts, and holds.
- A partner must have a verified payout destination. Store only the gateway fund-account token, destination type, masked account/UPI display, verification status, and audit metadata.
- A payout request is a server-created record with a unique idempotency key and a stable source reference. Repeated requests must return the existing record rather than create another transfer.
- Approval and execution are separate actions. The person who initiates a payout must not be the only person who approves it (maker-checker); SUPER_ADMIN policy controls thresholds and emergency holds.
- Before execution, lock the payable allocation and re-check the current ledger balance, dispute/refund state, verified destination, and available platform settlement balance inside a database transaction.
- Execute the gateway call with the persisted idempotency key. Do not hold a database transaction open while making a network request.
- Treat the provider's signed webhook or a verified server-to-server status lookup as the source of truth for final transfer status. A successful HTTP response to a create-transfer call is only `PROCESSING`, never `PAID` or `FAILED`; even a terminal-looking create response must not post a financial ledger movement.
- Webhook processing must verify the exact raw request body/signature, enforce event-ID uniqueness, tolerate duplicate and out-of-order events, and update the payout plus ledger atomically.
- A failed transfer must not silently release the liability or be retried with a new idempotency key. Reconcile the gateway's transfer state first.
- Every state transition records actor, timestamp, reason, gateway reference, and before/after values in the immutable audit trail.

## Ledger treatment

- Keep the existing booking-funds payable and service-partner payable control accounts distinct.
- At payout initiation, move the approved partner payable into a payout-in-transit liability account only once.
- On verified successful transfer, debit payout-in-transit and credit the gateway clearing/cash account according to the provider's settlement model.
- On a definitive failed or reversed transfer, reverse the in-transit movement back to partner payable. Never manufacture a balancing entry to hide a reconciliation difference.
- All money calculations use integer paise in application code and INR Decimal columns in PostgreSQL. Reject zero, negative, over-available, and currency-mismatched amounts.

## Admin operations

- Queue views: eligible, awaiting approval, processing, paid, failed, on hold, and reconciliation exceptions.
- Filters: partner, booking reference, date range, amount band, gateway reference, and status.
- Detail view: saved commission snapshot, captured payments, refunds, dispute state, ledger journal, destination mask, approval history, and gateway events.
- Actions require explicit confirmation and a reason; high-value actions require second-person approval.
- Exportable reconciliation report must compare internal payout records with gateway transfer reports and flag missing, duplicate, mismatched, and orphaned transfers.
- Do not expose bank details to general ADMIN users. Access to payout destination metadata is permission-scoped and masked.

## Provider / agency experience

- Show accrued, on-hold, processing, and paid amounts separately.
- Show payout destination verification state and a masked destination only.
- Allow destination changes only through the payout provider's verified onboarding flow; apply a cooling-off hold after a destination change.
- Provide a downloadable payout statement with booking reference, gross captured amount, saved platform commission, refunds/reversals, net payable, payout reference, and transfer date.
- Agency earnings belong to the agency legal/payee entity, not individual team members. Team members must never change payout destinations or initiate agency withdrawals.

## Provider selection and launch gates

Do not implement a live transfer adapter until all of these are confirmed:
1. A supported India marketplace payout provider and approved commercial account.
2. KYC, beneficiary/fund-account onboarding, bank/UPI verification, limits, fees, and settlement terms.
3. Official API documentation for idempotent transfers, signed webhooks, status lookup, reversals, and reconciliation reports.
4. Legal, tax, GST/TDS, grievance, refund, and marketplace fund-flow review.
5. Test-mode integration tests and operational runbooks for duplicate, delayed, failed, reversed, and disputed transfers.

The existing Razorpay merchant checkout integration does not by itself enable split settlements or provider payouts. Do not call the platform a custodian or describe funds as escrow-protected unless the provider agreement, legal structure, and actual product implementation support that claim.

## Acceptance tests before enabling payouts

- Concurrent requests for the same payable produce one payout record and one idempotency key.
- A dispute, pending refund, underpayment, missing KYC, unverified destination, or insufficient payable blocks approval and execution.
- A duplicate webhook cannot create a second ledger posting.
- An out-of-order success/failure event cannot regress a final paid state.
- A timeout after gateway transfer creation is reconciled by idempotency key/status lookup, not retried blindly.
- Maker cannot approve their own payout; unauthorized agency members cannot view or operate agency payout details.
- Ledger debits equal credits for every payout lifecycle transition.
- Reconciliation identifies all mismatched and orphaned gateway transfers.
- No live transfer can occur in development or test environments.
