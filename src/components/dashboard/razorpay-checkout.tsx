"use client";

import { useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { CreditCard, LoaderCircle } from "lucide-react";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void };
  }
}

type Order = { paymentId: string; orderId: string; amount: number; currency: string; keyId: string; kind: "DEPOSIT" | "BALANCE"; bookingReference: string; customerName: string; customerEmail: string };

export function RazorpayCheckout({ bookingId, amount, kind }: { bookingId: string; amount: string; kind: "DEPOSIT" | "BALANCE" }) {
  const [loading, setLoading] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function startCheckout() {
    setLoading(true);
    setMessage("");
    try {
      const RazorpayConstructor = window.Razorpay;
      if (!RazorpayConstructor) throw new Error("Secure checkout is still loading. Please try again.");
      const orderResponse = await fetch("/api/payments/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookingId }) });
      const orderBody = await orderResponse.json() as Order & { error?: string };
      if (!orderResponse.ok) throw new Error(orderBody.error || "Unable to create payment order.");
      if (orderBody.kind !== kind) throw new Error("Your payment amount has changed. Refresh this page before continuing.");
      const paymentLabel = kind === "BALANCE" ? "booking balance" : "booking deposit";
      const checkout = new RazorpayConstructor({
        key: orderBody.keyId,
        amount: orderBody.amount,
        currency: orderBody.currency,
        name: "CLIMENTO",
        description: `${paymentLabel} · ${orderBody.bookingReference}`,
        order_id: orderBody.orderId,
        prefill: { name: orderBody.customerName, email: orderBody.customerEmail },
        notes: { booking_reference: orderBody.bookingReference },
        theme: { color: "#202A44" },
        handler: async (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          const verify = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(response) });
          const result = await verify.json() as { status?: string; error?: string };
          if (!verify.ok) {
            setMessage(result.error || "Payment is not confirmed yet. Do not pay again; refresh this page shortly.");
            setLoading(false);
            return;
          }
          setMessage(result.status === "CAPTURED" ? "Payment received successfully." : "Payment authorized. Climento is waiting for capture confirmation.");
          setLoading(false);
          router.refresh();
        },
        modal: { ondismiss: () => setLoading(false) },
      });
      checkout.on("payment.failed", (response) => {
        setMessage(response.error?.description || "Payment failed. You can try again.");
        setLoading(false);
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to start checkout.");
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" onLoad={() => setScriptReady(true)} />
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><CreditCard className="h-5 w-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-extrabold text-midnight">{kind === "BALANCE" ? "Pay your remaining balance" : "Pay your booking deposit"}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Pay {amount} securely through Razorpay. Your payment is recorded only after Climento verifies capture confirmation.</p>
          <button type="button" onClick={startCheckout} disabled={loading || !scriptReady} className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-midnight px-6 text-sm font-bold text-white transition hover:bg-midnight/90 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
            {loading ? "Opening secure checkout..." : scriptReady ? `Pay ${amount}` : "Loading secure checkout..."}
          </button>
          {message ? <p role="status" className="mt-3 text-sm leading-6 text-slate-600">{message}</p> : null}
          <p className="mt-3 text-xs leading-5 text-slate-500">Never share your OTP, UPI PIN or card details with anyone. Climento does not store card or bank credentials.</p>
        </div>
      </div>
    </section>
  );
}
