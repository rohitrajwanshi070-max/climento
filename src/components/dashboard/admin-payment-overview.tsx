"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { issueAdminRefundAction } from "@/features/payments/actions";

type PaymentRow = {
  id: string; gatewayOrderId: string; gatewayPaymentId: string | null; status: string; kind: string;
  amount: string; amountRefunded: string; currency: string; createdAt: Date; capturedAt: Date | null;
  booking: { id: string; reference: string; status: string; customer: { user: { name: string; email: string } }; provider: { displayName: string } | null; agency: { name: string } | null };
  refunds: { id: string; amount: string; status: string; reason: string | null; createdAt: Date }[];
};

function rupees(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

function RefundForm({ payment }: { payment: PaymentRow }) {
  const [state, action] = useActionState(issueAdminRefundAction, initialFormState);
  return (
    <form action={action} className="mt-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
      <input type="hidden" name="paymentId" value={payment.id} />
      <label className="block text-xs font-bold text-midnight" htmlFor={`refund-${payment.id}`}>Reason for full remaining refund</label>
      <input id={`refund-${payment.id}`} name="reason" required minLength={10} maxLength={200} placeholder="Explain why this refund is approved" className="mt-2 w-full rounded-lg border border-midnight/15 bg-white px-3 py-2 text-sm text-midnight" />
      {state.fieldErrors?.reason ? <p className="mt-1 text-xs text-rose-700">{state.fieldErrors.reason}</p> : null}
      {state.error ? <div className="mt-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <SubmitButton pendingLabel="Sending refund...">Refund remaining {rupees(String(Number(payment.amount) - Number(payment.amountRefunded)))}</SubmitButton>
    </form>
  );
}

export function AdminPaymentOverview({ payments }: { payments: PaymentRow[] }) {
  if (!payments.length) return <div className="mt-8 rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No payment records yet. Accepted bookings will appear here after a customer starts checkout.</div>;
  return (
    <div className="mt-8 space-y-4">
      {payments.map((payment) => (
        <article key={payment.id} className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{payment.booking.reference} · {payment.kind}</p><h2 className="mt-1 font-display text-lg font-extrabold text-midnight">{rupees(payment.amount)}</h2><p className="mt-1 text-sm text-slate-600">{payment.booking.customer.user.name} · {payment.booking.customer.user.email}</p><p className="mt-1 text-xs text-slate-500">{payment.booking.provider?.displayName ?? payment.booking.agency?.name ?? "Professional"} · {payment.booking.status.replaceAll("_", " ")}</p></div>
            <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-extrabold text-midnight">{payment.status.replaceAll("_", " ")}</span>
          </div>
          <dl className="mt-4 grid gap-3 border-t border-midnight/10 pt-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Razorpay order</dt><dd className="mt-1 break-all font-mono text-xs text-midnight">{payment.gatewayOrderId}</dd></div>
            <div><dt className="text-xs text-slate-500">Razorpay payment</dt><dd className="mt-1 break-all font-mono text-xs text-midnight">{payment.gatewayPaymentId ?? "Not captured"}</dd></div>
            <div><dt className="text-xs text-slate-500">Refunded</dt><dd className="mt-1 font-semibold text-midnight">{rupees(payment.amountRefunded)}</dd></div>
          </dl>
          {payment.refunds.length ? <div className="mt-4 space-y-2 border-t border-midnight/10 pt-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Refund history</p>{payment.refunds.map((refund) => <p key={refund.id} className="text-sm text-slate-600">{rupees(refund.amount)} · {refund.status} · {refund.reason || "No reason"}</p>)}</div> : null}
          {["CAPTURED", "PARTIALLY_REFUNDED"].includes(payment.status) && Number(payment.amountRefunded) < Number(payment.amount) ? <RefundForm payment={payment} /> : null}
        </article>
      ))}
    </div>
  );
}
