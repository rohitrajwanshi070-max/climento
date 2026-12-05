-- Prevent one Razorpay subscription from being linked to multiple Climento subscriptions.
-- PostgreSQL unique indexes allow multiple NULL values, preserving non-gateway subscriptions.
CREATE UNIQUE INDEX "Subscription_gatewaySubscriptionId_key"
ON "Subscription"("gatewaySubscriptionId");
