import "server-only";
import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { reconcileRazorpayPayoutWebhook } from "@/features/payouts/webhook";
import { prisma } from "@/lib/prisma";
import { parseRupees, toDecimalString } from "@/lib/money";
import { canCaptureBookingPayment, getBookingPaymentPlan } from "@/lib/booking-payment";
import { canApplyBookingRefund, canReserveRefundAmount, isBookingFullyRefunded } from "@/lib/refund-reconciliation";
import { assertLedgerBalanced, buildBalancedLedgerLines } from "@/lib/ledger";
import { evaluatePaymentLedgerReconciliation } from "@/lib/payment-reconciliation";
import { evaluateLedgerIntegrity } from "@/lib/ledger-reconciliation";
import { matchesRazorpaySubscriptionCharge } from "@/lib/razorpay-subscription-charge";
import { decideCaptureReplay } from "@/lib/payment-capture";
import { isValidRazorpayOrderResponse, isValidRazorpayRefundResponse } from "@/lib/razorpay-contracts";
import { canAdminRetryWebhookEvent, decideWebhookClaim, isSameWebhookEvent, isSupportedRazorpayWebhookEvent, matchesPaymentWebhookStatus, matchesRefundWebhook } from "@/lib/payment-webhook";
import {
  createRazorpayOrder,
  createRazorpayRefund,
  fetchRazorpayPayment,
  razorpayKeyId,
  verifyRazorpayCheckoutSignature,
} from "@/lib/payments/razorpay";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function paymentMethod(value: string | undefined) {
  if (value === "upi") return "UPI" as const;
  if (value === "card") return "CARD" as const;
  if (value === "netbanking") return "NET_BANKING" as const;
  if (value === "wallet") return "WALLET" as const;
  return "OTHER" as const;
}

/** Persist a balanced, idempotent ledger posting inside the caller's DB transaction. */
async function postLedgerMovement(
  tx: Prisma.TransactionClient,
  input: { sourceType: string; sourceId: string; description: string; amount: bigint; debitAccount: string; creditAccount: string },
) {
  const lines = buildBalancedLedgerLines(input.amount, input.debitAccount, input.creditAccount);
  assertLedgerBalanced(lines);
  await tx.ledgerTransaction.create({
    data: {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      description: input.description,
      currency: "INR",
      entries: {
        create: lines.map((line) => ({
          accountCode: line.accountCode,
          direction: line.direction,
          amount: toDecimalString(line.amount),
          currency: "INR",
        })),
      },
    },
  });
}

export async function createBookingPaymentOrder(userId: string, bookingId: string): Promise<Result<{
  paymentId: string; orderId: string; amount: number; currency: string; keyId: string; kind: "DEPOSIT" | "BALANCE"; bookingReference: string; customerName: string; customerEmail: string;
}>> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Share the booking lock with customer cancellation and payment capture.
      // The reservation is persisted before this transaction releases the lock,
      // so cancellation cannot slip between the payable check and order creation.
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId} FOR UPDATE`);
      const booking = await tx.booking.findFirst({
        where: { id: bookingId, customer: { userId } },
        select: {
          id: true, reference: true, status: true, totalAmount: true, depositAmount: true, amountPaid: true,
          customer: { select: { user: { select: { name: true, email: true } } } },
        },
      });
      if (!booking) return { ok: false as const, error: "Booking not found." };

      // A refund reservation means the net paid balance is not final yet.
      // Do not create another checkout order until the signed gateway outcome
      // has reconciled the booking amountPaid and payment ledger.
      const pendingRefundCount = await tx.refund.count({
        where: { bookingId: booking.id, status: { in: ["PENDING", "PROCESSING"] } },
      });
      if (pendingRefundCount > 0) {
        return { ok: false as const, error: "A refund is still being processed for this booking. Please wait for its confirmed status before making another payment." };
      }

      const [activeDisputeCount, recentFailedPaymentCount] = await Promise.all([
        tx.dispute.count({ where: { bookingId: booking.id, status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
        tx.payment.count({
          where: {
            bookingId: booking.id,
            status: "FAILED",
            createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
          },
        }),
      ]);
      if (activeDisputeCount > 0) {
        return { ok: false as const, error: "A dispute is being reviewed for this booking. Payment is paused until Climento support resolves it." };
      }
      if (recentFailedPaymentCount >= 5) {
        await tx.auditLog.create({
          data: {
            actorId: userId,
            action: "payment.checkout_rate_limited",
            entityType: "Booking",
            entityId: booking.id,
            metadata: { bookingReference: booking.reference, failedAttemptsInLastHour: recentFailedPaymentCount },
          },
        });
        return { ok: false as const, error: "Too many unsuccessful payment attempts for this booking. Please contact Climento support before trying again." };
      }

      const plan = getBookingPaymentPlan({
        status: booking.status,
        totalAmount: parseRupees(booking.totalAmount.toString()),
        depositAmount: parseRupees(booking.depositAmount.toString()),
        amountPaid: parseRupees(booking.amountPaid.toString()),
      });
      if (!plan) {
        if (booking.status === "ACCEPTED") return { ok: false as const, error: "Your booking deposit has already been paid." };
        if ((booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS") && parseRupees(booking.amountPaid.toString()) < parseRupees(booking.depositAmount.toString())) {
          return { ok: false as const, error: "The deposit must be confirmed before the remaining balance can be paid." };
        }
        if (booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS") return { ok: false as const, error: "Your booking has no remaining balance." };
        return { ok: false as const, error: "Online payment is not available for this booking status." };
      }

      const amount = Number(plan.amount);
      if (!Number.isSafeInteger(amount) || amount < 100) return { ok: false as const, error: "The payment amount is outside the supported range." };

      const activeStatuses = ["CREATED", "PENDING", "AUTHORIZED", "FAILED"] as const;
      const existing = await tx.payment.findFirst({
        where: { bookingId: booking.id, gateway: "RAZORPAY", kind: plan.kind, amount: toDecimalString(plan.amount), status: { in: [...activeStatuses] } },
        orderBy: { createdAt: "desc" },
        select: { id: true, gatewayOrderId: true },
      });
      if (existing) {
        return { ok: true as const, data: { paymentId: existing.id, orderId: existing.gatewayOrderId, amount, currency: "INR", keyId: razorpayKeyId(), kind: plan.kind, bookingReference: booking.reference, customerName: booking.customer.user.name, customerEmail: booking.customer.user.email } };
      }

      // This external request is deliberately inside the short-lived booking
      // lock transaction. It prevents a cancellation from completing while an
      // unregistered gateway order is being created for the same booking.
      const order = await createRazorpayOrder({ amount, receipt: booking.reference, bookingId: booking.id });
      if (!isValidRazorpayOrderResponse(order, amount)) {
        throw new Error("Razorpay returned an order with an unexpected ID, amount, currency or state.");
      }
      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          gateway: "RAZORPAY",
          gatewayOrderId: order.id,
          idempotencyKey: "razorpay-" + plan.kind.toLowerCase() + ":" + booking.id + ":" + plan.amount.toString(),
          kind: plan.kind,
          status: "CREATED",
          amount: toDecimalString(plan.amount),
          currency: "INR",
        },
        select: { id: true, gatewayOrderId: true },
      });
      return { ok: true as const, data: { paymentId: payment.id, orderId: payment.gatewayOrderId, amount, currency: "INR", keyId: razorpayKeyId(), kind: plan.kind, bookingReference: booking.reference, customerName: booking.customer.user.name, customerEmail: booking.customer.user.email } };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, maxWait: 10_000, timeout: 30_000 });
  } catch (error) {
    console.error("[payments] order creation failed", error);
    return { ok: false, error: "We couldn't start checkout. Please check payment settings or try again later." };
  }
}

async function recordCapturedPayment(input: { orderId: string; paymentId: string; amount: number; currency: string; method?: string }) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { gateway: "RAZORPAY", gatewayOrderId: input.orderId },
      select: { id: true, bookingId: true, status: true, kind: true, amount: true, currency: true, gatewayPaymentId: true },
    });
    if (!payment) throw new Error("Payment order is not registered in Climento.");
    if (payment.currency !== input.currency || input.currency !== "INR" || Number(parseRupees(payment.amount.toString())) !== input.amount) throw new Error("Captured amount or currency does not match the registered payment order.");
    const replayDecision = decideCaptureReplay({ status: payment.status, registeredPaymentId: payment.gatewayPaymentId, incomingPaymentId: input.paymentId });
    if (replayDecision === "ALREADY_RECORDED") return { alreadyCaptured: true };
    if (replayDecision === "CONFLICT") throw new Error("A different Razorpay payment ID was received for an order already marked captured. Manual payment review is required.");

    // Keep a single lock order across capture and refund flows: Booking, then
    // Payment. The initial payment lookup above only discovers the booking ID;
    // its status/payment ID may be stale by the time this transaction gets the
    // booking lock (for example, checkout verification racing a webhook).
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${payment.bookingId} FOR UPDATE`);
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id} FOR UPDATE`);
    const lockedPayment = await tx.payment.findUnique({
      where: { id: payment.id },
      select: { id: true, bookingId: true, status: true, kind: true, amount: true, currency: true, gatewayPaymentId: true },
    });
    if (!lockedPayment || lockedPayment.bookingId !== payment.bookingId) throw new Error("Payment order changed while capture was being processed.");
    if (lockedPayment.currency !== input.currency || input.currency !== "INR" || Number(parseRupees(lockedPayment.amount.toString())) !== input.amount) {
      throw new Error("Captured amount or currency does not match the registered payment order.");
    }
    // Re-check replay identity only after acquiring the payment row lock. This
    // catches a second, different Razorpay payment ID that raced the first
    // capture instead of treating the stale CREATED snapshot as a harmless
    // duplicate.
    const lockedReplayDecision = decideCaptureReplay({
      status: lockedPayment.status,
      registeredPaymentId: lockedPayment.gatewayPaymentId,
      incomingPaymentId: input.paymentId,
    });
    if (lockedReplayDecision === "ALREADY_RECORDED") return { alreadyCaptured: true };
    if (lockedReplayDecision === "CONFLICT") {
      throw new Error("A different Razorpay payment ID was received for an order already marked captured. Manual payment review is required.");
    }

    const booking = await tx.booking.findUnique({
      where: { id: lockedPayment.bookingId },
      select: {
        id: true, reference: true, status: true, amountPaid: true, depositAmount: true,
        totalAmount: true, subtotal: true, addOnsTotal: true, discountTotal: true, taxTotal: true,
        customer: { select: { id: true, userId: true, user: { select: { name: true } } } },
        service: { select: { title: true } }, servicePackage: { select: { name: true } },
        provider: { select: { userId: true } }, agency: { select: { ownerId: true } },
      },
    });
    if (!booking) throw new Error("Booking not found for payment.");
    const captureAllowed = canCaptureBookingPayment({
      kind: lockedPayment.kind,
      status: booking.status,
      totalAmount: parseRupees(booking.totalAmount.toString()),
      depositAmount: parseRupees(booking.depositAmount.toString()),
      amountPaid: parseRupees(booking.amountPaid.toString()),
      paymentAmount: parseRupees(lockedPayment.amount.toString()),
    });
    if (!captureAllowed) throw new Error("This payment no longer matches the booking's payable balance or status.");

    const changed = await tx.payment.updateMany({
      where: { id: lockedPayment.id, status: { in: ["CREATED", "PENDING", "AUTHORIZED", "FAILED"] } },
      data: { gatewayPaymentId: input.paymentId, status: "CAPTURED", method: paymentMethod(input.method), capturedAt: new Date(), failureReason: null },
    });
    if (changed.count === 0) throw new Error("Payment state changed during capture. Manual review or a retry is required.");

    // Customer funds are recorded as a liability until fulfillment/refund rules
    // determine the final provider and platform allocation.
    await postLedgerMovement(tx, {
      sourceType: "PAYMENT_CAPTURE",
      sourceId: payment.id,
      description: "Razorpay payment captured for booking " + payment.bookingId,
      amount: parseRupees(payment.amount.toString()),
      debitAccount: "RAZORPAY_CLEARING",
      creditAccount: "BOOKING_FUNDS_PAYABLE",
    });

    // The booking row is still locked, so the amount validated above is the
    // exact pre-capture balance for this increment.
    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: { amountPaid: { increment: payment.amount } },
      select: { amountPaid: true, depositAmount: true, status: true },
    });
    const depositReached = updatedBooking.amountPaid.greaterThanOrEqualTo(updatedBooking.depositAmount);
    if (depositReached && updatedBooking.status === "ACCEPTED") {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CONFIRMED",
          confirmedAt: new Date(),
          history: { create: { fromStatus: "ACCEPTED", toStatus: "CONFIRMED", note: "Deposit payment captured by Razorpay" } },
        },
      });
    }
    await createInAppNotification(tx, {
      userId: booking.customer.userId,
      type: "PAYMENT_RECEIVED",
      title: "Payment received",
      body: payment.kind === "BALANCE" ? "Your remaining booking balance has been received and recorded." : "Your Climento booking deposit has been received and recorded.",
      link: `/customer/bookings/${booking.id}`,
    });
    // Prepare a booking-level invoice draft only after the full booking amount is
    // captured. The draft is deliberately not labelled a GST tax invoice: tax
    // registration and billing-address review must happen before issuance.
    if (updatedBooking.amountPaid.greaterThanOrEqualTo(booking.totalAmount)) {
      const existingInvoice = await tx.invoice.findFirst({
        where: { bookingId: booking.id },
        select: { id: true },
      });
      if (!existingInvoice) {
        const invoiceYear = new Date().getFullYear();
        const invoiceSubtotal = booking.subtotal.plus(booking.addOnsTotal).minus(booking.discountTotal);
        await tx.invoice.create({
          data: {
            number: `CLM-DRAFT-${invoiceYear}-${booking.reference}`,
            bookingId: booking.id,
            customerId: booking.customer.id,
            status: "DRAFT",
            currency: "INR",
            subtotal: invoiceSubtotal,
            taxTotal: booking.taxTotal,
            total: booking.totalAmount,
            billingName: booking.customer.user.name,
            lineItems: [
              { description: booking.service.title + " — " + booking.servicePackage.name, amount: invoiceSubtotal.toString() },
              ...(booking.taxTotal.greaterThan(0) ? [{ description: "Tax recorded on booking (requires review)", amount: booking.taxTotal.toString() }] : []),
            ],
          },
        });
      }
    }
    const professionalUserId = booking.provider?.userId ?? booking.agency?.ownerId;
    if (professionalUserId) await createInAppNotification(tx, {
      userId: professionalUserId,
      type: "PAYMENT_RECEIVED",
      title: payment.kind === "BALANCE" ? "Booking balance received" : "Booking deposit received",
      body: payment.kind === "BALANCE" ? "The customer has paid the remaining booking balance." : "The customer deposit for a booking has been captured.",
      link: booking.provider ? "/provider/bookings" : "/agency/bookings",
    });
    return { alreadyCaptured: false };
  });
}

export async function verifyCustomerCheckout(userId: string, input: { orderId: string; paymentId: string; signature: string }): Promise<Result<{ status: string }>> {
  try {
    if (input.orderId.length > 100 || input.paymentId.length > 100 || !/^[a-f0-9]{64}$/i.test(input.signature)
      || !verifyRazorpayCheckoutSignature(input.orderId, input.paymentId, input.signature)) {
      return { ok: false, error: "Payment signature could not be verified." };
    }
    const payment = await prisma.payment.findFirst({
      where: { gateway: "RAZORPAY", gatewayOrderId: input.orderId, booking: { customer: { userId } } },
      select: { id: true, status: true, amount: true },
    });
    if (!payment) return { ok: false, error: "This payment does not belong to your account." };
    const gatewayPayment = await fetchRazorpayPayment(input.paymentId);
    if (gatewayPayment.order_id !== input.orderId || gatewayPayment.currency !== "INR" || gatewayPayment.amount !== Number(parseRupees(payment.amount.toString()))) {
      return { ok: false, error: "The payment details do not match this booking." };
    }
    if (gatewayPayment.status === "captured") {
      await recordCapturedPayment({ orderId: input.orderId, paymentId: input.paymentId, amount: gatewayPayment.amount, currency: gatewayPayment.currency, method: gatewayPayment.method });
      return { ok: true, data: { status: "CAPTURED" } };
    }
    if (gatewayPayment.status === "authorized") {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: { in: ["CREATED", "PENDING", "AUTHORIZED", "FAILED"] } },
        data: { status: "AUTHORIZED", method: paymentMethod(gatewayPayment.method) },
      });
      // A capture webhook may win the race while this verification request is
      // in flight. Return the persisted state, never a stale AUTHORIZED label.
      const currentPayment = await prisma.payment.findUnique({
        where: { id: payment.id },
        select: { status: true },
      });
      if (!currentPayment) return { ok: false, error: "This payment order could not be found." };
      if (!["AUTHORIZED", "CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(currentPayment.status)) {
        return { ok: false, error: "The payment state changed while verification was running. Refresh the booking page." };
      }
      return { ok: true, data: { status: currentPayment.status } };
    }
    return { ok: false, error: "Razorpay has not confirmed this payment yet. Refresh the booking page in a moment." };
  } catch (error) {
    console.error("[payments] checkout verification failed", error);
    return { ok: false, error: "We couldn't verify this payment yet. If money was debited, do not pay again; contact support." };
  }
}

export async function processRazorpayWebhookEvent(eventId: string, eventType: string, payload: Prisma.InputJsonValue) {
  const existing = await prisma.paymentWebhookEvent.findUnique({ where: { gateway_eventId: { gateway: "RAZORPAY", eventId } }, select: { id: true, eventType: true, payload: true, processedAt: true, processingAt: true } });
  if (existing && !isSameWebhookEvent({ storedEventType: existing.eventType, storedPayload: existing.payload, incomingEventType: eventType, incomingPayload: payload })) {
    throw new Error("Razorpay reused a webhook event ID with different event content. Manual review is required.");
  }
  if (existing?.processedAt) return;
  let event;
  try {
    event = existing ?? await prisma.paymentWebhookEvent.create({ data: { gateway: "RAZORPAY", eventId, eventType, payload, signatureOk: true } });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    // A concurrent delivery may have inserted this event. Re-read it: only
    // acknowledge it when another worker has actually finished processing it.
    event = await prisma.paymentWebhookEvent.findUnique({
      where: { gateway_eventId: { gateway: "RAZORPAY", eventId } },
      select: { id: true, eventType: true, payload: true, processedAt: true, processingAt: true },
    });
    if (!event) throw error;
    if (!isSameWebhookEvent({ storedEventType: event.eventType, storedPayload: event.payload, incomingEventType: eventType, incomingPayload: payload })) {
      throw new Error("Razorpay reused a webhook event ID with different event content. Manual review is required.");
    }
    if (event.processedAt) return;
  }
  // Claim this delivery atomically. A duplicate request must not process an
  // event while another worker owns its lease. A stale lease is recoverable
  // after a crashed worker so Razorpay retries are not blocked forever.
  const leaseExpiredBefore = new Date(Date.now() - 15 * 60 * 1000);
  const claimed = await prisma.paymentWebhookEvent.updateMany({
    where: {
      id: event.id,
      processedAt: null,
      OR: [{ processingAt: null }, { processingAt: { lt: leaseExpiredBefore } }],
    },
    data: { processingAt: new Date(), error: null },
  });
  const claimDecision = decideWebhookClaim({ claimed: claimed.count > 0, processedAt: false });
  if (claimDecision === "RETRY") {
    // Another worker may have completed between our failed claim and this
    // read. Acknowledge only that completed case; otherwise return 500 so the
    // gateway retries after the current worker's lease expires or finishes.
    const latestEvent = await prisma.paymentWebhookEvent.findUnique({
      where: { id: event.id },
      select: { processedAt: true },
    });
    const latestDecision = decideWebhookClaim({
      claimed: false,
      processedAt: Boolean(latestEvent?.processedAt),
    });
    if (latestDecision === "ACKNOWLEDGE") return;
    throw new Error("Webhook event is still being processed by another worker; retry delivery.");
  }

  try {
    const root = payload as unknown as { payload?: { payment?: { entity?: { id?: string; order_id?: string; subscription_id?: string; method?: string; status?: string; amount?: number; currency?: string; created_at?: number } }; refund?: { entity?: { id?: string; payment_id?: string; amount?: number; status?: string; currency?: string } }; subscription?: { entity?: { id?: string; status?: string; current_start?: number; current_end?: number } } } };
    if (eventType.startsWith("payout.")) {
      await reconcileRazorpayPayoutWebhook(eventId, eventType, root as unknown as Parameters<typeof reconcileRazorpayPayoutWebhook>[2]);
    }

    if (eventType.startsWith("subscription.")) {
      const entity = root.payload?.subscription?.entity;
      if (!entity?.id || !entity.status) throw new Error("Razorpay subscription event is missing its subscription ID or status.");
      const expectedStatus: Record<string, string> = {
        "subscription.pending": "pending",
        "subscription.authenticated": "authenticated",
        "subscription.activated": "active",
        "subscription.charged": "active",
        "subscription.cancelled": "cancelled",
        "subscription.halted": "halted",
        "subscription.paused": "paused",
        "subscription.resumed": "active",
        "subscription.completed": "completed",
      };
      const expected = expectedStatus[eventType];
      if (!expected || entity.status !== expected) throw new Error("Razorpay subscription event type does not match the subscription entity status.");
      const subscription = await prisma.subscription.findFirst({
        where: { gatewaySubscriptionId: entity.id },
        select: { id: true, status: true, providerId: true, agencyId: true, billingInterval: true, plan: { select: { priceMonthly: true, priceYearly: true } } },
      });
      if (!subscription) throw new Error("Razorpay subscription is not linked to a Climento subscription.");
      const nextStatus = eventType === "subscription.cancelled" ? "CANCELLED"
        : eventType === "subscription.halted" || eventType === "subscription.paused" ? "PAST_DUE"
        : eventType === "subscription.completed" ? "EXPIRED"
        : eventType === "subscription.pending" || eventType === "subscription.authenticated" ? "TRIALING" : "ACTIVE";
      const periodStart = entity.current_start;
      const periodEnd = entity.current_end;
      if (eventType === "subscription.charged" || eventType === "subscription.activated") {
        if (!Number.isSafeInteger(periodStart) || !Number.isSafeInteger(periodEnd) || (periodStart as number) <= 0 || (periodEnd as number) <= (periodStart as number)) {
          throw new Error("Razorpay subscription renewal event has invalid billing period timestamps.");
        }
      }
      if (eventType === "subscription.charged") {
        const payment = root.payload?.payment?.entity;
        if (!payment?.id || !Number.isSafeInteger(payment.amount)) throw new Error("Razorpay recurring charge is missing its payment ID or amount.");
        const expectedPrice = subscription.billingInterval === "yearly" ? subscription.plan.priceYearly : subscription.plan.priceMonthly;
        if (!expectedPrice || !matchesRazorpaySubscriptionCharge({ subscriptionId: entity.id, expectedAmountPaise: expectedPrice ? parseRupees(expectedPrice.toString()) : 0n, payment })) {
          throw new Error("Razorpay recurring charge does not match the linked subscription, plan amount or INR currency.");
        }
        const capturedAmount = toDecimalString(BigInt(payment.amount!));
        const existingCharge = await prisma.subscriptionPayment.findUnique({ where: { gatewayPaymentId: payment.id }, select: { subscriptionId: true, amount: true, currency: true } });
        if (existingCharge) {
          if (existingCharge.subscriptionId !== subscription.id || existingCharge.amount.toString() !== capturedAmount || existingCharge.currency !== "INR") {
            throw new Error("Razorpay reused a subscription payment ID with different charge details.");
          }
        } else {
          try {
            await prisma.subscriptionPayment.create({ data: {
              subscriptionId: subscription.id, gatewayPaymentId: payment.id, amount: capturedAmount, currency: "INR", status: "CAPTURED",
              periodStart: new Date((periodStart as number) * 1000), periodEnd: new Date((periodEnd as number) * 1000),
              capturedAt: Number.isSafeInteger(payment.created_at) ? new Date((payment.created_at as number) * 1000) : new Date(),
            } });
          } catch (error) {
            if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
            const racedCharge = await prisma.subscriptionPayment.findUnique({ where: { gatewayPaymentId: payment.id }, select: { subscriptionId: true, amount: true, currency: true } });
            if (!racedCharge || racedCharge.subscriptionId !== subscription.id || racedCharge.amount.toString() !== capturedAmount || racedCharge.currency !== "INR") throw error;
          }
        }
      }
      const updated = await prisma.subscription.updateMany({
        where: { id: subscription.id, gatewaySubscriptionId: entity.id },
        data: {
          status: nextStatus,
          ...(eventType === "subscription.cancelled" ? { cancelAtPeriodEnd: false } : {}),
          ...(eventType === "subscription.activated" || eventType === "subscription.charged"
            ? { currentPeriodStart: new Date((periodStart as number) * 1000), currentPeriodEnd: new Date((periodEnd as number) * 1000) }
            : {}),
        },
      });
      if (updated.count !== 1) throw new Error("Climento subscription changed during Razorpay webhook reconciliation.");
      await prisma.auditLog.create({
        data: {
          actorId: null,
          action: "subscription.gateway_reconciled",
          entityType: "Subscription",
          entityId: subscription.id,
          metadata: { gatewaySubscriptionId: entity.id, eventType, previousStatus: subscription.status, nextStatus, eventId, providerId: subscription.providerId, agencyId: subscription.agencyId },
        },
      });
    }
    if (eventType === "payment.captured" || eventType === "payment.failed") {
      const entity = root.payload?.payment?.entity;
      if (!entity?.order_id || !entity.id) {
        throw new Error("Razorpay payment event is missing its order or payment ID.");
      }
      if (!matchesPaymentWebhookStatus(eventType, entity.status)) {
        throw new Error("Razorpay payment event type does not match the payment entity status.");
      }
      if (eventType === "payment.captured") {
        if (typeof entity.amount !== "number" || typeof entity.currency !== "string") {
          throw new Error("Razorpay capture event is missing amount or currency.");
        }
        await recordCapturedPayment({ orderId: entity.order_id, paymentId: entity.id, amount: entity.amount, currency: entity.currency, method: entity.method });
      } else {
        // Razorpay's payment.failed event describes one payment attempt, not
        // the entire order. The customer may retry the same order or another
        // attempt may already be AUTHORIZED. Marking the order FAILED here can
        // overwrite that valid state and make checkout verification stale.
        // Keep the order state unchanged; the signed webhook event itself is
        // retained in PaymentWebhookEvent for support/audit investigation.
      }
    }
    if (eventType === "refund.processed" || eventType === "refund.failed") {
      const entity = root.payload?.refund?.entity;
      if (!entity?.id) throw new Error("Razorpay refund event is missing its refund ID.");
      if (!matchesPaymentWebhookStatus(eventType, entity.status)) {
        throw new Error("Razorpay refund event type does not match the refund entity status.");
      }
      await prisma.$transaction(async (tx) => {
          const refund = await tx.refund.findUnique({ where: { gatewayRefundId: entity.id }, select: { id: true, paymentId: true, bookingId: true, amount: true, status: true } });
          if (!refund) throw new Error("Razorpay refund is not linked yet; retry this webhook after the refund record is linked.");

          // Serialize all refunds for a booking, then its payment. This prevents
          // concurrent refund webhooks from overwriting payment status or
          // deciding that a multi-payment booking is fully refunded too early.
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${refund.bookingId} FOR UPDATE`);
          await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payment" WHERE "id" = ${refund.paymentId} FOR UPDATE`);
          const lockedRefund = await tx.refund.findUniqueOrThrow({ where: { id: refund.id }, select: { id: true, paymentId: true, bookingId: true, amount: true, status: true, booking: { select: { customer: { select: { userId: true } } } } } });
          const linkedPayment = await tx.payment.findUniqueOrThrow({
            where: { id: lockedRefund.paymentId },
            select: { gatewayPaymentId: true, currency: true },
          });
          const expectedRefundAmountPaise = parseRupees(lockedRefund.amount.toString());
          if (expectedRefundAmountPaise <= 0n || expectedRefundAmountPaise > BigInt(Number.MAX_SAFE_INTEGER)) {
            throw new Error("Recorded refund amount exceeds the safe gateway integer range. Manual financial review is required.");
          }
          if (!matchesRefundWebhook({
            gatewayPaymentId: linkedPayment.gatewayPaymentId,
            paymentCurrency: linkedPayment.currency,
            incomingPaymentId: entity.payment_id,
            incomingCurrency: entity.currency,
            incomingAmount: entity.amount,
            expectedAmountPaise: Number(expectedRefundAmountPaise),
          })) {
            throw new Error("Razorpay refund payment, amount or currency does not match the recorded refund.");
          }
          if (lockedRefund.status === "PROCESSED" || lockedRefund.status === "FAILED") return;
          const processed = eventType === "refund.processed";
          const claimed = await tx.refund.updateMany({
            where: { id: lockedRefund.id, status: { in: ["PENDING", "PROCESSING"] } },
            data: { status: processed ? "PROCESSED" : "FAILED", processedAt: processed ? new Date() : null },
          });
          if (claimed.count === 0) return;
          // Keep a durable system audit entry for both successful and failed
          // gateway outcomes. This is committed atomically with the refund
          // state transition, and contains identifiers/amount only (no payload
          // or signature material).
          await tx.auditLog.create({
            data: {
              actorId: null,
              action: processed ? "payment.refund.gateway_processed" : "payment.refund.gateway_failed",
              entityType: "Refund",
              entityId: lockedRefund.id,
              metadata: {
                paymentId: lockedRefund.paymentId,
                bookingId: lockedRefund.bookingId,
                gatewayRefundId: entity.id,
                amount: lockedRefund.amount.toString(),
                eventType,
                eventId,
              },
            },
          });
          if (!processed) {
            await createInAppNotification(tx, {
              userId: lockedRefund.booking.customer.userId,
              type: "REFUND_UPDATE",
              title: "Refund could not be completed",
              body: "Razorpay reported that the refund could not be completed. The refunded balance has not been reduced. Contact Climento Support if you need help.",
              link: "/customer/bookings/" + lockedRefund.bookingId,
            });
          }
          if (processed) {
            // Keep the booking aggregate aligned with net captured funds.
            // Booking is locked above; this guarded decrement is atomic with the
            // payment/refund/ledger transition and cannot be replayed twice.
            const bookingPaid = await tx.booking.findUnique({
              where: { id: lockedRefund.bookingId },
              select: { amountPaid: true },
            });
            if (!bookingPaid || !canApplyBookingRefund({
              bookingAmountPaid: bookingPaid.amountPaid.toString(),
              refundAmount: lockedRefund.amount.toString(),
            })) {
              throw new Error("Refund amount exceeds the booking recorded captured balance. Manual financial review is required.");
            }
            const adjustedBooking = await tx.booking.updateMany({
              where: { id: lockedRefund.bookingId, amountPaid: { gte: lockedRefund.amount } },
              data: { amountPaid: { decrement: lockedRefund.amount } },
            });
            if (adjustedBooking.count !== 1) {
              throw new Error("Booking paid balance changed while refund was being reconciled. Manual financial review is required.");
            }

            await postLedgerMovement(tx, {
              sourceType: "REFUND_PROCESSED",
              sourceId: lockedRefund.id,
              description: "Razorpay refund processed for booking " + lockedRefund.bookingId,
              amount: parseRupees(lockedRefund.amount.toString()),
              debitAccount: "BOOKING_FUNDS_PAYABLE",
              creditAccount: "RAZORPAY_CLEARING",
            });
            const payment = await tx.payment.findUniqueOrThrow({ where: { id: lockedRefund.paymentId }, select: { amount: true, amountRefunded: true } });
            const nextRefunded = payment.amountRefunded.add(lockedRefund.amount);
            if (nextRefunded.greaterThan(payment.amount)) {
              throw new Error("Processed refunds exceed the captured payment amount. Manual financial review is required.");
            }
            const fullyRefunded = nextRefunded.equals(payment.amount);
            await tx.payment.update({ where: { id: lockedRefund.paymentId }, data: { amountRefunded: { increment: lockedRefund.amount }, status: fullyRefunded ? "REFUNDED" : "PARTIALLY_REFUNDED" } });

            // A booking may have separate deposit and balance payments. Mark it
            // REFUNDED only after every captured rupee across all those payments
            // has actually been returned, not merely when one payment is refunded.
            const capturedPayments = await tx.payment.findMany({
              where: { bookingId: lockedRefund.bookingId, status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
              select: { amount: true, amountRefunded: true },
            });
            const pendingRefunds = await tx.refund.count({
              where: { bookingId: lockedRefund.bookingId, status: { in: ["PENDING", "PROCESSING"] } },
            });
            const bookingFullyRefunded = isBookingFullyRefunded({
              capturedPayments: capturedPayments.map((item) => ({
                amount: parseRupees(item.amount.toString()),
                amountRefunded: parseRupees(item.amountRefunded.toString()),
              })),
              pendingRefundCount: pendingRefunds,
            });
            if (bookingFullyRefunded) {
              const booking = await tx.booking.findUnique({ where: { id: lockedRefund.bookingId }, select: { id: true, status: true, customer: { select: { userId: true } } } });
              if (booking && booking.status !== "REFUNDED") {
                await tx.booking.update({ where: { id: booking.id }, data: { status: "REFUNDED", history: { create: { fromStatus: booking.status, toStatus: "REFUNDED", note: "All captured booking payments were refunded through Razorpay." } } } });
                await createInAppNotification(tx, { userId: booking.customer.userId, type: "REFUND_UPDATE", title: "Refund completed", body: "Razorpay confirmed that all captured booking payments have been refunded. Check the original payment method for the credit.", link: "/customer/bookings/" + booking.id });
              }
            }            else {
              await createInAppNotification(tx, {
                userId: lockedRefund.booking.customer.userId,
                type: "REFUND_UPDATE",
                title: "Partial refund processed",
                body: "Razorpay confirmed a partial refund. Check the original payment method for the credit; any remaining eligible booking balance is unchanged.",
                link: "/customer/bookings/" + lockedRefund.bookingId,
              });
            }
          }
        });
    }
    await prisma.paymentWebhookEvent.update({ where: { id: event.id }, data: { processedAt: new Date(), processingAt: null, error: null } });
  } catch (error) {
    await prisma.paymentWebhookEvent.update({ where: { id: event.id }, data: { processingAt: null, error: error instanceof Error ? error.message.slice(0, 500) : "Webhook processing failed." } });
    throw error;
  }
}

/** Admin recovery for a failed or abandoned signed webhook; payload is never client-controlled. */
export async function retryAdminPaymentWebhookEvent(adminId: string, eventRecordId: string): Promise<Result<null>> {
  const event = await prisma.paymentWebhookEvent.findFirst({
    where: { id: eventRecordId, gateway: "RAZORPAY" },
    select: { id: true, eventId: true, eventType: true, payload: true, processedAt: true, processingAt: true, error: true },
  });
  if (!event) return { ok: false, error: "Webhook event not found." };
  if (!isSupportedRazorpayWebhookEvent(event.eventType) || !canAdminRetryWebhookEvent({
    eventType: event.eventType, processedAt: event.processedAt, processingAt: event.processingAt,
    error: event.error, now: new Date(),
  })) {
    return { ok: false, error: "This event is not eligible for manual retry. Active, completed or untouched events cannot be replayed." };
  }
  await prisma.auditLog.create({
    data: { actorId: adminId, action: "payment.webhook.admin_retry_requested", entityType: "PaymentWebhookEvent", entityId: event.id,
      metadata: { gateway: "RAZORPAY", eventId: event.eventId, eventType: event.eventType } },
  });
  try {
    await processRazorpayWebhookEvent(event.eventId, event.eventType, event.payload as Prisma.InputJsonValue);
    await prisma.auditLog.create({
      data: { actorId: adminId, action: "payment.webhook.admin_retry_completed", entityType: "PaymentWebhookEvent", entityId: event.id,
        metadata: { gateway: "RAZORPAY", eventId: event.eventId, eventType: event.eventType } },
    });
    return { ok: true, data: null };
  } catch (error) {
    await prisma.auditLog.create({
      data: { actorId: adminId, action: "payment.webhook.admin_retry_failed", entityType: "PaymentWebhookEvent", entityId: event.id,
        metadata: { gateway: "RAZORPAY", eventId: event.eventId, eventType: event.eventType,
          reason: error instanceof Error ? error.message.slice(0, 300) : "Webhook retry failed." } },
    });
    console.error("[payments] admin webhook retry failed", { eventRecordId: event.id });
    return { ok: false, error: "Webhook retry failed. The event remains available for financial review." };
  }
}

export async function getAdminLedgerOverview() {
  const [transactions, accountTotals, directionTotals] = await Promise.all([
    prisma.ledgerTransaction.findMany({
      orderBy: { postedAt: "desc" },
      take: 100,
      include: { entries: { orderBy: { createdAt: "asc" } } },
    }),
    prisma.ledgerEntry.groupBy({
      by: ["accountCode", "direction"],
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.ledgerEntry.groupBy({
      by: ["direction"],
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);
  const debit = directionTotals.find((row) => row.direction === "DEBIT")?._sum.amount ?? new Prisma.Decimal(0);
  const credit = directionTotals.find((row) => row.direction === "CREDIT")?._sum.amount ?? new Prisma.Decimal(0);

  return {
    transactions: transactions.map((transaction) => ({
      ...transaction,
      entries: transaction.entries.map((entry) => ({ ...entry, amount: entry.amount.toString() })),
    })),
    accountTotals: accountTotals.map((row) => ({
      accountCode: row.accountCode,
      direction: row.direction,
      amount: row._sum.amount?.toString() ?? "0.00",
      count: row._count._all,
    })),
    directionTotals: {
      debit: debit.toString(),
      credit: credit.toString(),
      difference: debit.sub(credit).abs().toString(),
      balanced: debit.equals(credit),
    },
  };
}

export async function getAdminPaymentOverview() {
  return prisma.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, gatewayOrderId: true, gatewayPaymentId: true, status: true, kind: true, amount: true, amountRefunded: true, currency: true, createdAt: true, capturedAt: true,
      booking: { select: { id: true, reference: true, status: true, customer: { select: { user: { select: { name: true, email: true } } } }, provider: { select: { displayName: true } }, agency: { select: { name: true } } } },
      refunds: { orderBy: { createdAt: "desc" }, select: { id: true, amount: true, status: true, reason: true, createdAt: true } },
    },
  }).then((rows) => rows.map((row) => ({
    ...row,
    amount: row.amount.toString(),
    amountRefunded: row.amountRefunded.toString(),
    refunds: row.refunds.map((refund) => ({ ...refund, amount: refund.amount.toString() })),
  })));
}

export async function issueAdminRefund(adminId: string, paymentId: string, amountRupees: string, reason: string): Promise<Result<{ refundId: string }>> {
  let requestedAmount: bigint;
  try { requestedAmount = parseRupees(amountRupees); } catch { return { ok: false, error: "Enter a valid refund amount in INR with up to two decimal places." }; }
  if (requestedAmount <= 0n) return { ok: false, error: "Refund amount must be greater than zero." };
  if (requestedAmount > BigInt(Number.MAX_SAFE_INTEGER)) return { ok: false, error: "Refund amount exceeds the safe gateway integer range. Contact financial support." };
  let reservation: { id: string; gatewayPaymentId: string; amount: Prisma.Decimal } | null = null;
  try {
    razorpayKeyId();
    reservation = await prisma.$transaction(async (tx) => {
      // Use the same Booking -> Payment lock order as refund webhooks. Booking
      // completion also locks Booking before checking pending refunds, so a
      // refund reservation cannot appear halfway through its completion check.
      const initialPayment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: { id: true, bookingId: true },
      });
      if (!initialPayment) throw new Error("Payment not found.");
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initialPayment.bookingId} FOR UPDATE`);
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payment" WHERE "id" = ${paymentId} FOR UPDATE`);
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        select: { id: true, bookingId: true, gateway: true, gatewayPaymentId: true, amount: true, amountRefunded: true, status: true, refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { amount: true } } },
      });
      if (!payment || payment.bookingId !== initialPayment.bookingId || payment.gateway !== "RAZORPAY" || !payment.gatewayPaymentId || !["CAPTURED", "PARTIALLY_REFUNDED"].includes(payment.status)) throw new Error("Only captured Razorpay payments can be refunded.");
      const reserved = payment.refunds.reduce((total, refund) => total.add(refund.amount), new Prisma.Decimal(0));
      const refundable = payment.amount.sub(payment.amountRefunded).sub(reserved);
      if (!refundable.greaterThan(0)) throw new Error("No refundable balance remains for this payment.");
      const requestedDecimal = new Prisma.Decimal(toDecimalString(requestedAmount));
      if (!canReserveRefundAmount({ capturedAmount: payment.amount.toString(), amountRefunded: payment.amountRefunded.toString(), reservedAmount: reserved.toString(), requestedAmount: toDecimalString(requestedAmount) })) throw new Error("Refund amount exceeds the remaining refundable balance after pending refund reservations.");
      const refund = await tx.refund.create({ data: { paymentId: payment.id, bookingId: payment.bookingId, amount: requestedDecimal, status: "PENDING", reason, requestedById: adminId } });
      // Record the admin decision atomically with the reserved refund. This
      // audit survives gateway timeouts and later manual exception handling.
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "payment.refund.reserved",
          entityType: "Payment",
          entityId: payment.id,
          metadata: { refundId: refund.id, amount: requestedDecimal.toString(), reason },
        },
      });
      return { id: refund.id, gatewayPaymentId: payment.gatewayPaymentId, amount: requestedDecimal };
    });
    const refundAmountPaiseBigInt = parseRupees(reservation.amount.toString());
    if (refundAmountPaiseBigInt <= 0n || refundAmountPaiseBigInt > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error("Reserved refund amount exceeds the safe gateway integer range. Manual financial review is required.");
    }
    const refundAmountPaise = Number(refundAmountPaiseBigInt);
    const response = await createRazorpayRefund(reservation.gatewayPaymentId, refundAmountPaise, reason);
    if (!isValidRazorpayRefundResponse(response, { paymentId: reservation.gatewayPaymentId, amountPaise: refundAmountPaise })) {
      throw new Error("Razorpay returned a refund with an unexpected ID, payment, amount or state. Manual gateway review is required.");
    }
    await prisma.refund.update({ where: { id: reservation.id }, data: { gatewayRefundId: response.id, status: "PROCESSING" } });
    await prisma.auditLog.create({ data: { actorId: adminId, action: "payment.refund.request", entityType: "Payment", entityId: paymentId, metadata: { refundId: reservation.id, amount: reservation.amount.toString(), gatewayRefundId: response.id } } });
    return { ok: true, data: { refundId: reservation.id } };
  } catch (error) {
    console.error("[payments] refund request failed", error);
    return { ok: false, error: reservation ? "Razorpay did not confirm the refund request. It remains pending for admin review; check the Razorpay dashboard before retrying." : error instanceof Error ? error.message : "We could not start the refund." };
  }
}


/**
 * Safe admin diagnostics for signed Razorpay webhook deliveries.
 * Payloads and signatures are intentionally excluded from this read model.
 */
export async function getAdminPaymentWebhookOverview() {
  const events = await prisma.paymentWebhookEvent.findMany({
    where: { processedAt: null },
    orderBy: { receivedAt: "desc" },
    take: 50,
    select: {
      id: true,
      eventId: true,
      eventType: true,
      receivedAt: true,
      processingAt: true,
      error: true,
    },
  });
  const staleBefore = Date.now() - 15 * 60 * 1000;
  return events.map((event): (typeof event & { state: "FAILED" | "STALE" | "PROCESSING" | "RECEIVED" }) => ({
    ...event,
    state: event.error
      ? "FAILED"
      : event.processingAt && event.processingAt.getTime() < staleBefore
        ? "STALE"
        : event.processingAt
          ? "PROCESSING"
          : "RECEIVED",
  }));
}


/**
 * Read-only queue of refunds that have remained pending beyond the operational
 * threshold. An old reservation without a gateway refund ID is especially
 * important: the gateway request may have succeeded even if our DB update failed.
 */

/**
 * Recent successfully processed gateway events for an admin audit trail.
 * Event payloads and signatures are deliberately never returned to the UI.
 */
export async function getAdminPaymentWebhookHistory() {
  const events = await prisma.paymentWebhookEvent.findMany({
    where: { processedAt: { not: null } },
    orderBy: { receivedAt: "desc" },
    take: 50,
    select: {
      id: true,
      eventId: true,
      eventType: true,
      receivedAt: true,
      processedAt: true,
    },
  });
  return events;
}

export async function getAdminRefundExceptionOverview() {
  const staleBefore = new Date(Date.now() - 15 * 60 * 1000);
  const refunds = await prisma.refund.findMany({
    where: {
      status: { in: ["PENDING", "PROCESSING"] },
      updatedAt: { lt: staleBefore },
    },
    orderBy: { updatedAt: "asc" },
    take: 100,
    select: {
      id: true,
      paymentId: true,
      bookingId: true,
      amount: true,
      status: true,
      gatewayRefundId: true,
      reason: true,
      createdAt: true,
      updatedAt: true,
      booking: { select: { reference: true } },
    },
  });
  return refunds.map((refund) => ({
    ...refund,
    amount: refund.amount.toString(),
    state: refund.gatewayRefundId ? "STALE" as const : "NEEDS_REVIEW" as const,
  }));
}


/**
 * Read-only reconciliation of recent captured payments/refunds against immutable ledger postings.
 * This is an internal consistency check, not a live gateway settlement reconciliation.
 */
export async function getAdminPaymentLedgerReconciliation() {
  const payments = await prisma.payment.findMany({
    where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
    orderBy: { updatedAt: "desc" }, take: 100,
    select: { id: true, status: true, amount: true, amountRefunded: true, refunds: { select: { id: true, amount: true, status: true } } },
  });
  const paymentIds = payments.map((payment) => payment.id);
  const refundIds = payments.flatMap((payment) => payment.refunds.map((refund) => refund.id));
  const transactions = paymentIds.length || refundIds.length ? await prisma.ledgerTransaction.findMany({
    where: { OR: [{ sourceType: "PAYMENT_CAPTURE", sourceId: { in: paymentIds } }, { sourceType: "REFUND_PROCESSED", sourceId: { in: refundIds } }] },
    select: { sourceType: true, sourceId: true, entries: { select: { accountCode: true, direction: true, amount: true } } },
  }) : [];
  const issues = evaluatePaymentLedgerReconciliation(
    payments.map((payment) => ({ id: payment.id, status: payment.status, amount: payment.amount.toString(), amountRefunded: payment.amountRefunded.toString(), refunds: payment.refunds.map((refund) => ({ id: refund.id, amount: refund.amount.toString(), status: refund.status })) })),
    transactions.map((transaction) => ({ sourceType: transaction.sourceType, sourceId: transaction.sourceId, entries: transaction.entries.map((entry) => ({ accountCode: entry.accountCode, direction: entry.direction, amount: entry.amount.toString() })) })),
  );
  return { checked: payments.length, issues };
}
/**
 * Read-only double-entry journal audit over the latest 500 ledger movements.
 * This is an internal database integrity check, not a gateway settlement report.
 */
export async function getAdminLedgerIntegrityOverview() {
  const transactions = await prisma.ledgerTransaction.findMany({
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true, sourceType: true, sourceId: true, currency: true,
      entries: { select: { accountCode: true, direction: true, amount: true, currency: true } },
    },
  });
  const issues = evaluateLedgerIntegrity(transactions.map((transaction) => ({
    id: transaction.id,
    sourceType: transaction.sourceType,
    sourceId: transaction.sourceId,
    currency: transaction.currency,
    entries: transaction.entries.map((entry) => ({
      accountCode: entry.accountCode,
      direction: entry.direction,
      amount: entry.amount.toString(),
      currency: entry.currency,
    })),
  })));
  return { checked: transactions.length, issues };
}

/** Issue a paid booking invoice only after finance checks. This is a commercial booking invoice, not a GST tax invoice. */
export async function issueAdminBookingInvoice(adminId: string, invoiceId: string): Promise<Result<{ number: string }>> {
  try {
    return await prisma.$transaction(async (tx) => {
      const initial = await tx.invoice.findUnique({ where: { id: invoiceId }, select: { id: true, bookingId: true } });
      if (!initial) return { ok: false as const, error: "Invoice draft not found." };
      await tx.$queryRawUnsafe('SELECT "id" FROM "Booking" WHERE "id" = $1 FOR UPDATE', initial.bookingId);
      await tx.$queryRawUnsafe('SELECT "id" FROM "Invoice" WHERE "id" = $1 FOR UPDATE', invoiceId);
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId }, select: { id: true, number: true, status: true, total: true, taxTotal: true, bookingId: true, customerId: true, billingName: true, billingAddress: true, booking: { select: { reference: true, amountPaid: true, totalAmount: true } } } });
      if (!invoice) return { ok: false as const, error: "Invoice draft not found." };
      if (invoice.status !== "DRAFT") return { ok: false as const, error: "Only an unissued invoice draft can be issued." };
      if (!invoice.billingName?.trim() || !invoice.billingAddress?.trim()) return { ok: false as const, error: "Customer billing name and address must be saved before issuance." };
      if (invoice.taxTotal.greaterThan(0)) return { ok: false as const, error: "This booking contains a tax amount. A qualified tax review is required before issuing any invoice." };
      if (invoice.booking.amountPaid.lessThan(invoice.booking.totalAmount) || invoice.total.greaterThan(invoice.booking.amountPaid)) return { ok: false as const, error: "The booking is not fully paid. The invoice cannot be issued." };
      const [refundCount, paymentTotals] = await Promise.all([
        tx.refund.count({ where: { bookingId: invoice.bookingId } }),
        tx.payment.aggregate({ where: { bookingId: invoice.bookingId, status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } }, _sum: { amount: true } }),
      ]);
      if (refundCount > 0) return { ok: false as const, error: "A refund exists for this booking. Finance reconciliation is required before invoice issuance." };
      if (!paymentTotals._sum.amount || paymentTotals._sum.amount.lessThan(invoice.total)) return { ok: false as const, error: "Captured gateway payments do not cover the invoice total." };
      const number = "CLM-INV-" + new Date().getFullYear() + "-" + invoice.booking.reference;
      const updated = await tx.invoice.update({ where: { id: invoice.id }, data: { number, status: "PAID", issuedAt: new Date(), paidAt: new Date() }, select: { number: true } });
      await tx.auditLog.create({ data: { actorId: adminId, action: "invoice.issue", entityType: "Invoice", entityId: invoice.id, metadata: { number: updated.number, bookingReference: invoice.booking.reference, total: invoice.total.toString(), documentType: "COMMERCIAL_BOOKING_INVOICE_NOT_GST" } } });
      await createInAppNotification(tx, { userId: invoice.customerId, type: "PAYMENT_RECEIVED", title: "Your booking invoice is ready", body: "Invoice " + updated.number + " has been issued for your fully paid booking.", link: "/customer/bookings/" + invoice.bookingId + "/invoice" });
      return { ok: true as const, data: { number: updated.number } };
    });
  } catch (error) { console.error("[payments] invoice issuance failed", error); return { ok: false, error: "Invoice issuance failed. Please review the booking and payment records." }; }
}

export async function saveCustomerInvoiceBillingDetails(userId: string, input: { invoiceId: string; billingName: string; billingAddress: string; billingGstin: string }): Promise<Result<null>> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe('SELECT "id" FROM "Invoice" WHERE "id" = $1 FOR UPDATE', input.invoiceId);
      const invoice = await tx.invoice.findFirst({
        where: { id: input.invoiceId, customer: { userId }, status: "DRAFT" },
        select: { id: true, bookingId: true, billingName: true, billingAddress: true },
      });
      if (!invoice) return { ok: false as const, error: "Editable invoice draft not found in your account." };
      await tx.invoice.update({ where: { id: invoice.id }, data: { billingName: input.billingName, billingAddress: input.billingAddress, billingGstin: input.billingGstin || null } });
      await tx.auditLog.create({
        data: { actorId: userId, action: "invoice.billing_details.update", entityType: "Invoice", entityId: invoice.id, metadata: { bookingId: invoice.bookingId, hasGstin: Boolean(input.billingGstin) } },
      });
      return { ok: true as const, data: null };
    });
  } catch (error) {
    console.error("[payments] customer invoice billing details update failed", error);
    return { ok: false, error: "Billing details could not be saved. Please try again." };
  }
}
