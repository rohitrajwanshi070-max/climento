ALTER TABLE "SubscriptionPlan" ADD COLUMN "gatewayPlanMonthlyId" TEXT;
ALTER TABLE "SubscriptionPlan" ADD COLUMN "gatewayPlanYearlyId" TEXT;
CREATE UNIQUE INDEX "SubscriptionPlan_gatewayPlanMonthlyId_key" ON "SubscriptionPlan"("gatewayPlanMonthlyId");
CREATE UNIQUE INDEX "SubscriptionPlan_gatewayPlanYearlyId_key" ON "SubscriptionPlan"("gatewayPlanYearlyId");
ALTER TABLE "Subscription" ADD COLUMN "billingInterval" TEXT NOT NULL DEFAULT 'monthly';
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_billingInterval_check" CHECK ("billingInterval" IN ('monthly', 'yearly'));
