-- Customer-requested booking rescheduling with professional approval.
CREATE TYPE "RescheduleRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "RescheduleRequest" (
  "id" TEXT NOT NULL,
  "bookingId" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "proposedAvailabilityId" TEXT NOT NULL,
  "previousStartAt" TIMESTAMPTZ(3) NOT NULL,
  "previousEndAt" TIMESTAMPTZ(3) NOT NULL,
  "proposedStartAt" TIMESTAMPTZ(3) NOT NULL,
  "proposedEndAt" TIMESTAMPTZ(3) NOT NULL,
  "message" VARCHAR(500),
  "status" "RescheduleRequestStatus" NOT NULL DEFAULT 'PENDING',
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "RescheduleRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RescheduleRequest_time_order" CHECK ("proposedEndAt" > "proposedStartAt")
);

CREATE INDEX "RescheduleRequest_bookingId_status_createdAt_idx" ON "RescheduleRequest"("bookingId", "status", "createdAt");
CREATE INDEX "RescheduleRequest_proposedAvailabilityId_idx" ON "RescheduleRequest"("proposedAvailabilityId");
CREATE UNIQUE INDEX "RescheduleRequest_one_pending_per_booking" ON "RescheduleRequest"("bookingId") WHERE "status" = 'PENDING';
ALTER TABLE "RescheduleRequest" ADD CONSTRAINT "RescheduleRequest_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
