-- Database-level backstops for marketplace financial integrity.
-- These checks complement (and do not replace) transactional row locks and application validation.

ALTER TABLE "Payout"
  ADD CONSTRAINT "Payout_positive_amount"
  CHECK ("amount" > 0);

ALTER TABLE "Payout"
  ADD CONSTRAINT "Payout_exactly_one_owner"
  CHECK (num_nonnulls("providerId", "agencyId") = 1);

ALTER TABLE "PayoutItem"
  ADD CONSTRAINT "PayoutItem_amounts_valid"
  CHECK (
    "grossAmount" > 0
    AND "commissionAmount" >= 0
    AND "commissionAmount" <= "grossAmount"
    AND "netAmount" > 0
    AND "netAmount" = "grossAmount" - "commissionAmount"
  );

ALTER TABLE "LedgerEntry"
  ADD CONSTRAINT "LedgerEntry_positive_amount"
  CHECK ("amount" > 0);

-- A booking may have only one active dispute even if two requests race
-- outside the normal application transaction/locking path.
CREATE UNIQUE INDEX "Dispute_one_active_per_booking"
  ON "Dispute" ("bookingId")
  WHERE "status" IN ('OPEN', 'UNDER_REVIEW');
