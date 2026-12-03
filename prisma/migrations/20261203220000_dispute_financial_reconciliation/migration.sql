ALTER TABLE "Dispute"
  ADD COLUMN "financialReconciledAt" TIMESTAMP(3),
  ADD COLUMN "financialReconciledById" TEXT,
  ADD COLUMN "financialReconciliationNote" TEXT;

CREATE INDEX "Dispute_status_financialReconciledAt_idx"
  ON "Dispute"("status", "financialReconciledAt");
