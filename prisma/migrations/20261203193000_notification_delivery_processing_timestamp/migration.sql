ALTER TABLE "NotificationDelivery" ADD COLUMN "processingAt" TIMESTAMP(3);

UPDATE "NotificationDelivery"
SET "processingAt" = "createdAt"
WHERE "status" = 'PROCESSING'::"DeliveryStatus" AND "processingAt" IS NULL;
