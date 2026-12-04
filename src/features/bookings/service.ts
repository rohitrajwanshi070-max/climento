import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { depositFor, parsePercentToBps, parseRupees, splitCommission, toDecimalString } from "@/lib/money";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { evaluateBookingAbuse } from "@/lib/booking-abuse";
import { reserveBookingPromotion } from "./promotion";
import type { BookingRequestInput } from "./schemas";

type BookingResult = { ok: true; reference: string } | { ok: false; error: string };

function settingBps(value: Prisma.JsonValue | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 10_000) return fallback;
  return value;
}

function makeReference() {
  return `CLM-${randomBytes(5).toString("hex").toUpperCase()}`;
}

/**
 * Creates a customer request against a published professional package and one
 * provider-owned AVAILABLE slot. The availability row is locked while checking
 * overlap so simultaneous requests for the same slot cannot both pass.
 */
export async function createCustomerBookingRequest(userId: string, input: BookingRequestInput): Promise<BookingResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({
        where: { userId },
        select: { id: true, user: { select: { id: true, status: true, emailVerifiedAt: true } } },
      });
      if (!customer || customer.user.status !== "ACTIVE" || !customer.user.emailVerifiedAt) {
        return { ok: false as const, error: "Please verify your email and activate your customer account before booking." };
      }

      const packageRecord = await tx.package.findFirst({
        where: {
          id: input.packageId,
          serviceId: input.serviceId,
          isActive: true,
          service: {
            status: "PUBLISHED",
            provider: {
              isActive: true,
              verificationStatus: "VERIFIED",
              user: { status: "ACTIVE" },
            },
          },
        },
        select: {
          id: true, name: true, tier: true, price: true, currency: true, inclusions: true,
          service: {
            select: {
              id: true, title: true, providerId: true,
              provider: { select: { id: true, userId: true, displayName: true, commissionRateOverride: true } },
            },
          },
        },
      });
      if (!packageRecord?.service.providerId || !packageRecord.service.provider) {
        return { ok: false as const, error: "This package is no longer available. Refresh the professional's page and try another package." };
      }

      // Booking abuse controls: prevent self-dealing, duplicate requests for the
      // same slot and high-volume pending-request bursts before creating a record.
      const recentWindow = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const recentPendingRequests = await tx.booking.count({
        where: {
          customerId: customer.id,
          status: "PENDING",
          createdAt: { gte: recentWindow },
        },
      });
      const baseAbuseDecision = evaluateBookingAbuse({
        customerUserId: customer.user.id,
        providerUserId: packageRecord.service.provider.userId,
        recentPendingRequests,
        duplicateActiveSlot: false,
      });
      if (baseAbuseDecision.blocked) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "booking.abuse.blocked",
            entityType: "BookingRequest",
            metadata: {
              serviceId: packageRecord.service.id,
              providerId: packageRecord.service.providerId,
              signals: baseAbuseDecision.signals,
              recentPendingRequests,
            },
          },
        });
        if (baseAbuseDecision.signals.includes("SELF_BOOKING")) {
          return { ok: false as const, error: "You cannot book your own professional account." };
        }
        return { ok: false as const, error: "You have too many pending booking requests. Wait for existing requests to be resolved before creating another." };
      }

      // Serialize calendar creation with booking requests for this provider.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Provider" WHERE "id" = ${packageRecord.service.providerId} FOR UPDATE`);

      const initialSlot = await tx.availability.findFirst({
        where: {
          id: input.availabilitySlotId,
          providerId: packageRecord.service.providerId,
          status: "AVAILABLE",
          startsAt: { gt: new Date() },
        },
        select: { id: true },
      });
      if (!initialSlot) {
        return { ok: false as const, error: "That time is no longer available. Refresh the page and choose another slot." };
      }

      // Serialise booking requests that target this exact availability row.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Availability" WHERE "id" = ${initialSlot.id} FOR UPDATE`);

      const slot = await tx.availability.findFirst({
        where: { id: initialSlot.id, providerId: packageRecord.service.providerId, status: "AVAILABLE" },
        select: { id: true, startsAt: true, endsAt: true },
      });
      if (!slot || slot.startsAt <= new Date()) {
        return { ok: false as const, error: "That time is no longer available. Refresh the page and choose another slot." };
      }

      const duplicateActiveSlot = await tx.booking.findFirst({
        where: {
          customerId: customer.id,
          providerId: packageRecord.service.providerId,
          status: { in: ["PENDING", "ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: slot.endsAt },
          endAt: { gt: slot.startsAt },
        },
        select: { id: true },
      });
      if (duplicateActiveSlot) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "booking.abuse.blocked",
            entityType: "BookingRequest",
            metadata: {
              serviceId: packageRecord.service.id,
              providerId: packageRecord.service.providerId,
              signals: ["DUPLICATE_SLOT"],
              recentPendingRequests,
            },
          },
        });
        return { ok: false as const, error: "You already have an active request with this professional for this time. Open your existing booking instead." };
      }

      const conflict = await tx.booking.findFirst({
        where: {
          providerId: packageRecord.service.providerId,
          status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
          startAt: { lt: slot.endsAt },
          endAt: { gt: slot.startsAt },
        },
        select: { id: true },
      });
      if (conflict) {
        return { ok: false as const, error: "This time is already reserved by an accepted booking. Please choose another available slot." };
      }

      const settings = await tx.platformSetting.findMany({
        where: { key: { in: ["commission.default_bps", "booking.default_deposit_bps"] } },
        select: { key: true, value: true },
      });
      const settingMap = new Map<string, Prisma.JsonValue>(settings.map((item) => [item.key, item.value] as const));
      const defaultCommissionBps = settingBps(settingMap.get("commission.default_bps"), 1000);
      const depositBps = settingBps(settingMap.get("booking.default_deposit_bps"), 3000);
      const providerOverride = packageRecord.service.provider.commissionRateOverride;
      const commissionBps = providerOverride
        ? parsePercentToBps(providerOverride.toString())
        : defaultCommissionBps;

      const subtotal = parseRupees(packageRecord.price.toString());
      const promotion = await reserveBookingPromotion(tx, input.promotionCode, subtotal);
      if (!promotion.ok) return { ok: false as const, error: promotion.error };
      const total = subtotal - promotion.discount;
      const deposit = depositFor(total, depositBps);
      const commission = splitCommission(total, commissionBps);
      const reference = makeReference();

      await tx.booking.create({
        data: {
          reference,
          customerId: customer.id,
          providerId: packageRecord.service.providerId,
          serviceId: packageRecord.service.id,
          packageId: packageRecord.id,
          promotionId: promotion.promotionId,
          status: "PENDING",
          eventName: input.eventName,
          eventNotes: input.eventNotes ?? null,
          guestCount: input.guestCount ?? null,
          startAt: slot.startsAt,
          endAt: slot.endsAt,
          venueName: input.venueName ?? null,
          venueAddress: input.venueAddress ?? null,
          currency: packageRecord.currency,
          subtotal: toDecimalString(subtotal),
          addOnsTotal: "0.00",
          discountTotal: toDecimalString(promotion.discount),
          taxTotal: "0.00",
          totalAmount: toDecimalString(total),
          depositAmount: toDecimalString(deposit),
          amountPaid: "0.00",
          commissionRate: (commissionBps / 100).toFixed(2),
          commissionAmount: toDecimalString(commission.commission),
          packageSnapshot: {
            serviceTitle: packageRecord.service.title,
            professionalName: packageRecord.service.provider.displayName,
            packageName: packageRecord.name,
            tier: packageRecord.tier,
            price: toDecimalString(subtotal),
            discount: toDecimalString(promotion.discount),
            promotionCode: input.promotionCode ?? null,
            currency: packageRecord.currency,
            depositPercent: (depositBps / 100).toFixed(2),
            inclusions: packageRecord.inclusions,
          },
          history: {
            create: {
              fromStatus: null,
              toStatus: "PENDING",
              actorId: userId,
              note: "Booking request submitted by customer",
            },
          },
        },
      });

      await createInAppNotification(tx, {
        userId: packageRecord.service.provider.userId,
        type: "BOOKING_REQUESTED",
        title: "New booking request",
        body: `A customer has requested ${packageRecord.service.title} for ${input.eventName}.`,
        link: "/provider/bookings",
      });

      return { ok: true as const, reference };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    console.error("[booking] could not create customer booking request", error);
    return { ok: false, error: "We couldn't submit your booking request right now. Please try again." };
  }
}
