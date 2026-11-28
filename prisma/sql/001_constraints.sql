-- CLIMENTO: constraints and indexes that Prisma's schema language cannot express.
--
-- HOW TO APPLY (once, right after the first migration):
--   1. npx prisma migrate dev --name init            (creates the tables)
--   2. npx prisma migrate dev --create-only --name constraints
--   3. Paste the contents of THIS file into the new prisma/migrations/<timestamp>_constraints/migration.sql
--   4. npx prisma migrate dev                        (applies it)
--
-- Table and column names are Prisma's defaults (quoted, case-sensitive).
-- STATUS: written by hand and NOT yet executed against a database. Run step 4 on a scratch database first.

CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Exactly one owner (provider XOR agency) on listing-owned tables -----------------------------
ALTER TABLE "Service"       ADD CONSTRAINT "Service_one_owner"       CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Portfolio"     ADD CONSTRAINT "Portfolio_one_owner"     CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "ServiceArea"   ADD CONSTRAINT "ServiceArea_one_owner"   CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Booking"       ADD CONSTRAINT "Booking_one_owner"       CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Commission"    ADD CONSTRAINT "Commission_one_owner"    CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "PayoutAccount" ADD CONSTRAINT "PayoutAccount_one_owner" CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Payout"        ADD CONSTRAINT "Payout_one_owner"        CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Subscription"  ADD CONSTRAINT "Subscription_one_owner"  CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Favourite"     ADD CONSTRAINT "Favourite_one_target"    CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Review"        ADD CONSTRAINT "Review_one_target"       CHECK (num_nonnulls("providerId", "agencyId") = 1);
ALTER TABLE "Availability"  ADD CONSTRAINT "Availability_one_owner"  CHECK (num_nonnulls("providerId", "agencyId", "memberId") >= 1);

-- 2. Value sanity -------------------------------------------------------------------------------
ALTER TABLE "Review"  ADD CONSTRAINT "Review_rating_range"  CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_time_order"   CHECK ("endAt" > "startAt");
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_money_valid"  CHECK (
  "subtotal" >= 0 AND "addOnsTotal" >= 0 AND "discountTotal" >= 0 AND "taxTotal" >= 0
  AND "totalAmount" >= 0 AND "depositAmount" >= 0 AND "depositAmount" <= "totalAmount"
  AND "amountPaid" >= 0 AND "commissionAmount" >= 0 AND "commissionAmount" <= "totalAmount"
  AND "commissionRate" BETWEEN 0 AND 100
);
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amount_valid" CHECK ("amount" > 0 AND "amountRefunded" >= 0 AND "amountRefunded" <= "amount");
ALTER TABLE "Refund"  ADD CONSTRAINT "Refund_amount_valid"  CHECK ("amount" > 0);
ALTER TABLE "Package" ADD CONSTRAINT "Package_price_valid"  CHECK ("price" >= 0 AND "depositPercent" BETWEEN 0 AND 100);
ALTER TABLE "Provider" ADD CONSTRAINT "Provider_rating_valid" CHECK ("ratingAvg" BETWEEN 0 AND 5);
ALTER TABLE "Agency"   ADD CONSTRAINT "Agency_rating_valid"   CHECK ("ratingAvg" BETWEEN 0 AND 5);

-- 3. Double-booking prevention ------------------------------------------------------------------
-- A slot is held from ACCEPTED onwards (PENDING requests do not block: several customers may ask
-- for the same date and the professional chooses). The application must still lock the provider row
-- inside a transaction; this constraint is the database-level backstop that makes a race impossible.
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_no_provider_overlap"
  EXCLUDE USING gist (
    "providerId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  ) WHERE ("providerId" IS NOT NULL AND "status" IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'));

ALTER TABLE "Booking" ADD CONSTRAINT "Booking_no_member_overlap"
  EXCLUDE USING gist (
    "assignedMemberId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  ) WHERE ("assignedMemberId" IS NOT NULL AND "status" IN ('ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'));

-- 4. Search and autocomplete indexes (pg_trgm) --------------------------------------------------
CREATE INDEX "Service_title_trgm_idx"      ON "Service"  USING gin ("title" gin_trgm_ops);
CREATE INDEX "Provider_displayName_trgm_idx" ON "Provider" USING gin ("displayName" gin_trgm_ops);
CREATE INDEX "Agency_name_trgm_idx"        ON "Agency"   USING gin ("name" gin_trgm_ops);
CREATE INDEX "District_name_trgm_idx"      ON "District" USING gin ("name" gin_trgm_ops);
CREATE INDEX "City_name_trgm_idx"          ON "City"     USING gin ("name" gin_trgm_ops);
CREATE INDEX "Locality_name_trgm_idx"      ON "Locality" USING gin ("name" gin_trgm_ops);
