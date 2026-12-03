-- A payout batch must equal the sum of its immutable booking allocations.
-- Deferred checks allow the payout and its items to be inserted in one transaction.

CREATE FUNCTION "check_payout_allocation_total"() RETURNS trigger AS $$
DECLARE
  target_id TEXT;
  payout_amount DECIMAL(12,2);
  allocated_amount DECIMAL(18,2);
  allocation_count BIGINT;
BEGIN
  IF TG_TABLE_NAME = 'Payout' THEN
    target_id := NEW."id";
  ELSIF TG_OP = 'DELETE' THEN
    target_id := OLD."payoutId";
  ELSE
    target_id := NEW."payoutId";
  END IF;

  SELECT "amount" INTO payout_amount
    FROM "Payout"
   WHERE "id" = target_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT COUNT(*), COALESCE(SUM("netAmount"), 0)
    INTO allocation_count, allocated_amount
    FROM "PayoutItem"
   WHERE "payoutId" = target_id;

  IF allocation_count < 1 OR allocated_amount <> payout_amount THEN
    RAISE EXCEPTION 'Payout % allocation total % does not match payout amount %',
      target_id, allocated_amount, payout_amount;
  END IF;

  IF TG_TABLE_NAME = 'PayoutItem' AND TG_OP = 'UPDATE' AND OLD."payoutId" <> NEW."payoutId" THEN
    SELECT "amount" INTO payout_amount FROM "Payout" WHERE "id" = OLD."payoutId";
    SELECT COUNT(*), COALESCE(SUM("netAmount"), 0)
      INTO allocation_count, allocated_amount
      FROM "PayoutItem" WHERE "payoutId" = OLD."payoutId";
    IF FOUND AND (allocation_count < 1 OR allocated_amount <> payout_amount) THEN
      RAISE EXCEPTION 'Payout % allocation total % does not match payout amount %',
        OLD."payoutId", allocated_amount, payout_amount;
    END IF;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "Payout_allocation_total_on_commit"
AFTER INSERT OR UPDATE ON "Payout"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "check_payout_allocation_total"();

CREATE CONSTRAINT TRIGGER "PayoutItem_allocation_total_on_commit"
AFTER INSERT OR UPDATE OR DELETE ON "PayoutItem"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "check_payout_allocation_total"();
