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
type CurrentSubscription = { id: string; status: string; billingInterval: string; currentPeriodEnd: string; cancelAtPeriodEnd: boolean; plan: { name: string } } | null;
type Plan = { id: string; code: string; name: string; description: string | null; priceMonthly: string; priceYearly: string | null; features: unknown };
export function SubscriptionPlansCheckout({ plans, currentSubscription }: { plans: Plan[]; currentSubscription: CurrentSubscription }) {
  const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
  const [busyPlan, setBusyPlan] = useState("");
  const [scriptReady, setScriptReady] = useState(false);
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const router = useRouter();
  async function cancelSubscription() {
    if (!currentSubscription || cancelling) return;
    setCancelling(true); setMessage("");
    try {
      const response = await fetch("/api/subscriptions/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscriptionId: currentSubscription.id }) });
      const result = await response.json() as { cancelAtPeriodEnd?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || "Could not cancel subscription.");
      setMessage(result.cancelAtPeriodEnd ? "Cancellation scheduled. Your plan remains active until the current billing period ends." : "Razorpay confirmed subscription cancellation.");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Cancellation failed."); }
    finally { setCancelling(false); }
  }
  async function checkout(plan: Plan) {
    setBusyPlan(plan.id); setMessage("");
    try {
      if (!window.Razorpay) throw new Error("Secure checkout is still loading.");
      const response = await fetch("/api/subscriptions/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId: plan.id, interval }) });
      const data = await response.json() as { subscriptionId?: string; keyId?: string; error?: string };
      if (!response.ok || !data.subscriptionId || !data.keyId) throw new Error(data.error || "Could not start subscription checkout.");
      const checkout = new window.Razorpay({
        key: data.keyId, subscription_id: data.subscriptionId, name: "CLIMENTO",
        description: `${plan.name} · ${interval} subscription`,
        theme: { color: "#202A44" },
        handler: async (result: { razorpay_subscription_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          const verified = await fetch("/api/subscriptions/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result) });
          const outcome = await verified.json() as { status?: string; error?: string };
          if (!verified.ok) setMessage(outcome.error || "Payment submitted. Climento is awaiting gateway confirmation.");
          else setMessage(outcome.status === "ACTIVE" ? "Subscription activated." : "Checkout received. Your subscription status will update after Razorpay confirmation.");
          setBusyPlan(""); router.refresh();
        },
        modal: { ondismiss: () => setBusyPlan("") },
      });
      checkout.on("payment.failed", (result) => { setMessage(result.error?.description || "Subscription payment failed. You can retry."); setBusyPlan(""); });
      checkout.open();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Checkout could not be opened."); setBusyPlan(""); }
  }
  return <section className="rounded-3xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-7">
    <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" onLoad={() => setScriptReady(true)} />
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-midnight">Professional plans</h2><p className="mt-1 text-sm text-slate-600">Secure recurring billing through Razorpay. Renewal status is updated from signed gateway webhooks.</p></div>
      <div className="inline-flex rounded-full border border-midnight/10 p-1"><button type="button" onClick={() => setInterval("monthly")} className={`rounded-full px-4 py-2 text-xs font-bold ${interval === "monthly" ? "bg-midnight text-white" : "text-midnight"}`}>Monthly</button><button type="button" onClick={() => setInterval("yearly")} className={`rounded-full px-4 py-2 text-xs font-bold ${interval === "yearly" ? "bg-midnight text-white" : "text-midnight"}`}>Yearly</button></div>
    </div>
    {currentSubscription ? <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-bold text-midnight">{currentSubscription.plan.name} · {currentSubscription.status.replaceAll("_"," ")}</p><p className="mt-1 text-xs text-slate-600">Current period ends {new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(new Date(currentSubscription.currentPeriodEnd))}{currentSubscription.cancelAtPeriodEnd ? " · Cancellation scheduled" : ""}</p></div>{!currentSubscription.cancelAtPeriodEnd ? <button type="button" onClick={() => void cancelSubscription()} disabled={cancelling} className="rounded-full border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700 disabled:opacity-50">{cancelling ? "Requesting…" : "Cancel at period end"}</button> : null}</div></div> : null}
    {plans.length ? <div className="mt-5 grid gap-4 md:grid-cols-2">{plans.map((plan) => { const price = interval === "monthly" ? plan.priceMonthly : plan.priceYearly; return <article key={plan.id} className="rounded-2xl border border-midnight/10 p-5"><h3 className="font-display text-lg font-extrabold text-midnight">{plan.name}</h3>{plan.description ? <p className="mt-1 text-sm text-slate-600">{plan.description}</p> : null}<p className="mt-4 text-2xl font-extrabold text-midnight">₹{price ?? "—"}<span className="text-xs font-semibold text-slate-500"> / {interval === "monthly" ? "month" : "year"}</span></p><button type="button" onClick={() => void checkout(plan)} disabled={!price || !scriptReady || Boolean(busyPlan)} className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-midnight px-5 text-sm font-bold text-white disabled:opacity-50">{busyPlan === plan.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}{busyPlan === plan.id ? "Opening checkout…" : scriptReady ? "Subscribe securely" : "Loading checkout…"}</button></article>; })}</div> : <p className="mt-5 text-sm text-slate-600">No active subscription plans are available yet.</p>}
    {message ? <p role="status" className="mt-4 text-sm text-slate-700">{message}</p> : null}
  </section>;
}
