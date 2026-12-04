CREATE INDEX "NotificationDelivery_status_channel_processingAt_idx"
ON "NotificationDelivery"("status", "channel", "processingAt");
