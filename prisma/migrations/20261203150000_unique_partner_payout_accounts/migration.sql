-- A partner has one active payout destination. NULLs remain allowed for the other owner type.
CREATE UNIQUE INDEX "PayoutAccount_providerId_key" ON "PayoutAccount"("providerId");
CREATE UNIQUE INDEX "PayoutAccount_agencyId_key" ON "PayoutAccount"("agencyId");
