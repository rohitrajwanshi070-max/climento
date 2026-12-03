-- One RazorpayX payout can reconcile to exactly one Climento payout record.
-- PostgreSQL permits multiple NULL values in a unique index, so unsubmitted reservations remain valid.
CREATE UNIQUE INDEX "Payout_gatewayPayoutId_key" ON "Payout"("gatewayPayoutId");
