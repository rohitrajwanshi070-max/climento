CREATE TYPE "VerificationRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TABLE "VerificationRequest" (
"id" TEXT NOT NULL, "submittedById" TEXT NOT NULL, "providerId" TEXT, "agencyId" TEXT,
"legalName" VARCHAR(120) NOT NULL, "businessType" VARCHAR(80) NOT NULL, "registrationReference" VARCHAR(120),
"websiteUrl" VARCHAR(300), "explanation" VARCHAR(2000) NOT NULL,
"status" "VerificationRequestStatus" NOT NULL DEFAULT 'PENDING', "adminNote" VARCHAR(1000),
"reviewedById" TEXT, "reviewedAt" TIMESTAMPTZ(3), "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"updatedAt" TIMESTAMPTZ(3) NOT NULL, CONSTRAINT "VerificationRequest_pkey" PRIMARY KEY ("id"),
CONSTRAINT "VerificationRequest_exactly_one_target" CHECK (("providerId" IS NOT NULL)::int + ("agencyId" IS NOT NULL)::int = 1)
);
CREATE INDEX "VerificationRequest_status_createdAt_idx" ON "VerificationRequest"("status", "createdAt");
CREATE INDEX "VerificationRequest_submittedById_createdAt_idx" ON "VerificationRequest"("submittedById", "createdAt");
CREATE INDEX "VerificationRequest_providerId_status_idx" ON "VerificationRequest"("providerId", "status");
CREATE INDEX "VerificationRequest_agencyId_status_idx" ON "VerificationRequest"("agencyId", "status");
CREATE UNIQUE INDEX "VerificationRequest_one_pending_provider" ON "VerificationRequest"("providerId") WHERE "providerId" IS NOT NULL AND "status" = 'PENDING';
CREATE UNIQUE INDEX "VerificationRequest_one_pending_agency" ON "VerificationRequest"("agencyId") WHERE "agencyId" IS NOT NULL AND "status" = 'PENDING';
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "Provider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VerificationRequest" ADD CONSTRAINT "VerificationRequest_agencyId_fkey" FOREIGN KEY ("agencyId") REFERENCES "Agency"("id") ON DELETE CASCADE ON UPDATE CASCADE;
