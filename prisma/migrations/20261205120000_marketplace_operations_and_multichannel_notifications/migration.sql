ALTER TYPE "AuthTokenType" ADD VALUE 'PHONE_VERIFICATION';

ALTER TABLE "AuthToken" ADD COLUMN "targetPhone" TEXT;
ALTER TABLE "User" ADD COLUMN "smsNotificationsEnabled" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "whatsappNotificationsEnabled" BOOLEAN NOT NULL DEFAULT false;
