-- Store RazorpayX contact reference and enforce unique fund account mapping.
ALTER TABLE "PayoutAccount" ADD COLUMN "gatewayContactId" TEXT;
CREATE UNIQUE INDEX "PayoutAccount_gatewayFundAccountId_key" ON "PayoutAccount"("gatewayFundAccountId");
