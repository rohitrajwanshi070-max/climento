CREATE TYPE "VerificationDocumentScanStatus" AS ENUM ('PENDING_SCAN', 'CLEAN', 'INFECTED', 'SCAN_FAILED');
CREATE TABLE "VerificationDocument" (
  "id" TEXT NOT NULL,
  "verificationRequestId" TEXT NOT NULL,
  "uploadedById" TEXT NOT NULL,
  "storage" "StorageProvider" NOT NULL,
  "storageKey" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "scanStatus" "VerificationDocumentScanStatus" NOT NULL DEFAULT 'PENDING_SCAN',
  "scanProvider" TEXT,
  "scanResult" TEXT,
  "scannedAt" TIMESTAMP(3),
  "retentionUntil" TIMESTAMP(3),
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VerificationDocument_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VerificationDocument_storageKey_key" ON "VerificationDocument"("storageKey");
CREATE INDEX "VerificationDocument_verificationRequestId_scanStatus_idx" ON "VerificationDocument"("verificationRequestId", "scanStatus");
CREATE INDEX "VerificationDocument_scanStatus_retentionUntil_idx" ON "VerificationDocument"("scanStatus", "retentionUntil");
CREATE INDEX "VerificationDocument_uploadedById_createdAt_idx" ON "VerificationDocument"("uploadedById", "createdAt");
ALTER TABLE "VerificationDocument" ADD CONSTRAINT "VerificationDocument_verificationRequestId_fkey" FOREIGN KEY ("verificationRequestId") REFERENCES "VerificationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationDocument" ADD CONSTRAINT "VerificationDocument_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
