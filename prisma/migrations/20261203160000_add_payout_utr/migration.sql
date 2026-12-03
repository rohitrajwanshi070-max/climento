-- Preserve the bank UTR returned by RazorpayX for partner and finance reconciliation.
ALTER TABLE "Payout" ADD COLUMN "gatewayUtr" TEXT;
