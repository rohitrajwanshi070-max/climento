-- Support admin payment reconciliation and webhook/refund exception queues.
CREATE INDEX "Payment_status_updatedAt_idx" ON "Payment"("status", "updatedAt");
CREATE INDEX "PaymentWebhookEvent_processedAt_receivedAt_idx" ON "PaymentWebhookEvent"("processedAt", "receivedAt");
CREATE INDEX "Refund_status_updatedAt_idx" ON "Refund"("status", "updatedAt");
