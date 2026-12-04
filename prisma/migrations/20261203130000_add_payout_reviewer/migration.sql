-- Record the administrator who reviewed/reserved a payout. The transfer initiator must be a different administrator.
ALTER TABLE "Payout" ADD COLUMN "reviewedById" TEXT;
