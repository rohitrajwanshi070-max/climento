import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { IssueInvoiceForm } from "@/components/dashboard/issue-invoice-form";

export const dynamic = "force-dynamic";

function inr(value: { toString(): string }) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(value.toString()));
}

export default async function AdminInvoicesPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const invoices = await prisma.invoice.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, number: true, status: true, subtotal: true, taxTotal: true, total: true,
      billingName: true, createdAt: true,
      booking: { select: { reference: true, status: true } },
      customer: { select: { user: { select: { name: true, email: true } } } },
    },
  });

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Invoice management"
      description="Review and issue paid commercial booking invoices after payment and refund reconciliation."
      nextStepTitle="Review before issuing"
      nextStepDescription="Issuance is blocked when tax is recorded, a refund exists, or captured payments do not cover the booking total. Issued documents are commercial booking invoices, never GST tax invoices."
    >
      <section className="mt-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-midnight">Recent invoice records</h2>
          <span className="rounded-full bg-ivory px-3 py-1 text-xs font-bold text-midnight">{invoices.length} records</span>
        </div>
        <div className="mt-5 divide-y divide-midnight/10">
          {invoices.map((invoice) => (
            <article key={invoice.id} className="grid gap-3 py-5 first:pt-0 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-midnight">{invoice.number}</h3>
                  <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase text-amber-800">{invoice.status}</span>
                </div>
                <p className="mt-1 text-sm text-slate-700">{invoice.customer.user.name} · {invoice.customer.user.email}</p>
                <p className="mt-1 text-xs text-slate-500">Booking {invoice.booking.reference} · {invoice.booking.status.replaceAll("_", " ")} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(invoice.createdAt)}</p>
                {invoice.status === "DRAFT" ? <IssueInvoiceForm invoiceId={invoice.id} /> : <p className="mt-2 text-xs font-semibold text-emerald-700">Issued {invoice.status.toLowerCase()}</p>}
              </div>
              <dl className="grid grid-cols-3 gap-4 text-right text-xs sm:min-w-64">
                <div><dt className="text-slate-500">Subtotal</dt><dd className="mt-1 font-semibold text-midnight">{inr(invoice.subtotal)}</dd></div>
                <div><dt className="text-slate-500">Tax</dt><dd className="mt-1 font-semibold text-midnight">{inr(invoice.taxTotal)}</dd></div>
                <div><dt className="text-slate-500">Total</dt><dd className="mt-1 font-extrabold text-midnight">{inr(invoice.total)}</dd></div>
              </dl>
            </article>
          ))}
          {!invoices.length ? <p className="py-10 text-center text-sm text-slate-500">No invoice drafts have been generated yet. A draft is created after a booking is fully paid.</p> : null}
        </div>
      </section>
    </DashboardHome>
  );
}
