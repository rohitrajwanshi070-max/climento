import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { Container } from "@/components/ui/container";
import { PrintReceiptButton } from "@/components/dashboard/print-receipt-button";

export const dynamic = "force-dynamic";
const money = (value: { toString(): string }) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value.toString()));
const date = (value: Date) => new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(value);

export default async function CustomerBookingInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireRole(["CUSTOMER"]);
  const { id } = await params;
  const invoice = await prisma.invoice.findFirst({
    where: { bookingId: id, customer: { userId: user.id }, status: { in: ["ISSUED", "PAID"] } },
    orderBy: { issuedAt: "desc" },
    select: {
      number: true, status: true, subtotal: true, taxTotal: true, total: true, billingName: true, billingAddress: true, billingGstin: true, issuedAt: true,
      booking: { select: { id: true, reference: true, startAt: true, service: { select: { title: true } }, servicePackage: { select: { name: true } }, provider: { select: { displayName: true } }, agency: { select: { name: true } } } },
      customer: { select: { user: { select: { name: true, email: true } } } }
    }
  });
  if (!invoice || !invoice.issuedAt) notFound();
  const seller = invoice.booking.provider?.displayName ?? invoice.booking.agency?.name ?? "Creative professional";
  return (
    <main className="min-h-screen bg-ivory py-8 sm:py-12"><Container className="max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden"><Link href={"/customer/bookings/" + id} className="text-sm font-semibold text-midnight">← Back to booking</Link><PrintReceiptButton /></div>
      <article className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-wrap justify-between gap-4 border-b border-midnight/10 pb-6"><div><p className="font-display text-2xl font-black text-midnight">CLIMENTO</p><p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Paid booking invoice</p></div><div className="text-right"><p className="font-mono text-sm font-bold text-midnight">{invoice.number}</p><p className="mt-1 text-xs text-slate-500">Issued {date(invoice.issuedAt)}</p><p className="mt-1 text-xs font-bold text-emerald-700">PAID</p></div></header>
        <section className="grid gap-5 border-b border-midnight/10 py-6 sm:grid-cols-2"><div><p className="text-xs font-bold uppercase text-slate-500">Bill to</p><p className="mt-2 font-bold text-midnight">{invoice.billingName || invoice.customer.user.name}</p><p className="text-sm text-slate-600">{invoice.customer.user.email}</p>{invoice.billingAddress ? <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{invoice.billingAddress}</p> : null}{invoice.billingGstin ? <p className="mt-1 text-sm text-slate-600">GSTIN: {invoice.billingGstin}</p> : null}</div><div><p className="text-xs font-bold uppercase text-slate-500">Service provider</p><p className="mt-2 font-bold text-midnight">{seller}</p><p className="text-sm text-slate-600">{invoice.booking.service.title} · {invoice.booking.servicePackage.name}</p><p className="mt-1 text-sm text-slate-600">Booking {invoice.booking.reference}</p><p className="text-sm text-slate-600">Event date: {date(invoice.booking.startAt)}</p></div></section>
        <section className="py-6"><h1 className="font-display text-lg font-extrabold text-midnight">Amount summary</h1><dl className="mt-4 space-y-3 text-sm"><div className="flex justify-between gap-4"><dt className="text-slate-600">Service and add-ons (net of discounts)</dt><dd className="font-semibold text-midnight">{money(invoice.subtotal)}</dd></div>{Number(invoice.taxTotal) > 0 ? <div className="flex justify-between gap-4"><dt className="text-slate-600">Tax recorded</dt><dd className="font-semibold text-midnight">{money(invoice.taxTotal)}</dd></div> : null}<div className="flex justify-between border-t border-midnight/10 pt-3 text-base"><dt className="font-extrabold text-midnight">Total paid</dt><dd className="font-extrabold text-midnight">{money(invoice.total)}</dd></div></dl></section>
        <footer className="border-t border-midnight/10 pt-5 text-xs leading-5 text-slate-500"><p>This is a commercial booking invoice for the recorded Climento booking payment. It is not a GST tax invoice and does not represent a tax credit document. Any GST treatment must be confirmed separately by the responsible registered supplier.</p><p className="mt-2 font-semibold text-midnight">CLIMENTO · Click Memory Forever</p></footer>
      </article>
    </Container></main>
  );
}
