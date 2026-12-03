-- Correctly validate both sides when a payout item is moved between batches.
-- FOUND is local to the immediately preceding SQL statement, so preserve the
-- payout lookup result before running the allocation aggregate query.

CREATE OR REPLACE FUNCTION "check_payout_allocation_total"() RETURNS trigger AS $$
DECLARE
  target_id TEXT;
  payout_amount DECIMAL(12,2);
  allocated_amount DECIMAL(18,2);
  allocation_count BIGINT;
  payout_exists BOOLEAN;
BEGIN
  IF TG_TABLE_NAME = 'Payout' THEN
    target_id := NEW."id";
  ELSIF TG_OP = 'DELETE' THEN
    target_id := OLD."payoutId";
  ELSE
    target_id := NEW."payoutId";
  END IF;

  SELECT EXISTS(SELECT 1 FROM "Payout" WHERE "id" = target_id)
    INTO payout_exists;

  IF payout_exists THEN
    SELECT "amount" INTO payout_amount FROM "Payout" WHERE "id" = target_id;
    SELECT COUNT(*), COALESCE(SUM("netAmount"), 0)
      INTO allocation_count, allocated_amount
      FROM "PayoutItem" WHERE "payoutId" = target_id;

    IF allocation_count < 1 OR allocated_amount <> payout_amount THEN
      RAISE EXCEPTION 'Payout % allocation total % does not match payout amount %',
        target_id, allocated_amount, payout_amount;
    END IF;
  END IF;

  IF TG_TABLE_NAME = 'PayoutItem'
     AND TG_OP = 'UPDATE'
     AND OLD."payoutId" <> NEW."payoutId" THEN
    SELECT EXISTS(SELECT 1 FROM "Payout" WHERE "id" = OLD."payoutId")
      INTO payout_exists;

    IF payout_exists THEN
      SELECT "amount" INTO payout_amount
        FROM "Payout" WHERE "id" = OLD."payoutId";
      SELECT COUNT(*), COALESCE(SUM("netAmount"), 0)
        INTO allocation_count, allocated_amount
        FROM "PayoutItem" WHERE "payoutId" = OLD."payoutId";

      IF allocation_count < 1 OR allocated_amount <> payout_amount THEN
        RAISE EXCEPTION 'Payout % allocation total % does not match payout amount %',
          OLD."payoutId", allocated_amount, payout_amount;
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
