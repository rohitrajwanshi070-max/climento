ALTER TABLE "SubscriptionPlan" ADD COLUMN "gatewayPlanId" TEXT;
CREATE UNIQUE INDEX "SubscriptionPlan_gatewayPlanId_key" ON "SubscriptionPlan"("gatewayPlanId");
ALTER TABLE "Subscription" ADD COLUMN "billingInterval" TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_billingInterval_check" CHECK ("billingInterval" IN ('monthly', 'yearly'));
