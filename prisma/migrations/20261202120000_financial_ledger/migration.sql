-- CLIMENTO double-entry ledger. Existing payment records are not backfilled:
-- only verified captures/refunds processed after this migration create ledger postings.
CREATE TYPE "LedgerDirection" AS ENUM ('DEBIT', 'CREDIT');

CREATE TABLE "LedgerTransaction" (
  "id" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LedgerTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LedgerEntry" (
  "id" TEXT NOT NULL,
  "transactionId" TEXT NOT NULL,
  "accountCode" TEXT NOT NULL,
  "direction" "LedgerDirection" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LedgerEntry_amount_positive" CHECK ("amount" > 0),
  CONSTRAINT "LedgerEntry_currency_inr" CHECK ("currency" = 'INR')
);

CREATE UNIQUE INDEX "LedgerTransaction_sourceType_sourceId_key"
  ON "LedgerTransaction"("sourceType", "sourceId");
CREATE INDEX "LedgerTransaction_postedAt_idx" ON "LedgerTransaction"("postedAt");
CREATE INDEX "LedgerEntry_accountCode_createdAt_idx" ON "LedgerEntry"("accountCode", "createdAt");
CREATE INDEX "LedgerEntry_transactionId_idx" ON "LedgerEntry"("transactionId");

ALTER TABLE "LedgerEntry"
  ADD CONSTRAINT "LedgerEntry_transactionId_fkey"
  FOREIGN KEY ("transactionId") REFERENCES "LedgerTransaction"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Enforce double-entry balance at transaction commit, not just in application code.
CREATE FUNCTION "check_ledger_transaction_balanced"() RETURNS trigger AS $$
DECLARE
  target_id TEXT;
  entry_count BIGINT;
  debit_total DECIMAL(18,2);
  credit_total DECIMAL(18,2);
BEGIN
  IF TG_TABLE_NAME = 'LedgerTransaction' THEN
    target_id := NEW."id";
  ELSE
    target_id := NEW."transactionId";
  END IF;

  SELECT COUNT(*),
         COALESCE(SUM(CASE WHEN "direction" = 'DEBIT' THEN "amount" ELSE 0 END), 0),
         COALESCE(SUM(CASE WHEN "direction" = 'CREDIT' THEN "amount" ELSE 0 END), 0)
    INTO entry_count, debit_total, credit_total
    FROM "LedgerEntry"
   WHERE "transactionId" = target_id;

  IF entry_count < 2 OR debit_total <> credit_total THEN
    RAISE EXCEPTION 'Ledger transaction % is not balanced (entries %, debits %, credits %)',
      target_id, entry_count, debit_total, credit_total;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "LedgerTransaction_balanced_on_commit"
AFTER INSERT ON "LedgerTransaction"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "check_ledger_transaction_balanced"();

CREATE CONSTRAINT TRIGGER "LedgerEntry_balanced_on_commit"
AFTER INSERT ON "LedgerEntry"
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION "check_ledger_transaction_balanced"();

-- Financial journal rows are append-only. Corrections must be compensating entries.
CREATE FUNCTION "reject_ledger_mutation"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Ledger records are immutable; post a compensating transaction instead.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "LedgerTransaction_immutable"
BEFORE UPDATE OR DELETE ON "LedgerTransaction"
FOR EACH ROW EXECUTE FUNCTION "reject_ledger_mutation"();

CREATE TRIGGER "LedgerEntry_immutable"
BEFORE UPDATE OR DELETE ON "LedgerEntry"
FOR EACH ROW EXECUTE FUNCTION "reject_ledger_mutation"();
