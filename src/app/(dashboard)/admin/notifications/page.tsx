import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { retryNotificationEmailAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [rows, counts] = await Promise.all([
    prisma.notificationDelivery.findMany({
      where: { channel: "EMAIL" },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true, status: true, attempts: true, error: true, createdAt: true, sentAt: true,
        notification: { select: { title: true, user: { select: { name: true, email: true, emailVerifiedAt: true, status: true } } } },
      },
    }),
    prisma.notificationDelivery.groupBy({ by: ["status"], where: { channel: "EMAIL" }, _count: { _all: true } }),
  ]);
  const totals = new Map(counts.map((item) => [item.status, item._count._all]));
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Operations</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-midnight">Email delivery queue</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review queued, sent and failed notification emails. Retrying a failed delivery places it back in the queue; it does not send immediately.</p>
      <section className="mt-6 grid gap-3 sm:grid-cols-5">
        {["QUEUED", "PROCESSING", "SENT", "FAILED", "SKIPPED"].map((status) => (
          <article key={status} className="rounded-2xl border border-midnight/10 bg-white p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{status}</p>
            <p className="mt-2 font-display text-2xl font-extrabold tabular-nums text-midnight">{totals.get(status as never) ?? 0}</p>
          </article>
        ))}
      </section>
      <section className="mt-8 space-y-3">
        {rows.length ? rows.map((row) => (
          <article key={row.id} className="rounded-2xl border border-midnight/10 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-bold text-midnight">{row.notification.title}</h2>
                <p className="mt-1 text-sm text-slate-600">{row.notification.user.name} · {row.notification.user.email}</p>
                <p className="mt-1 text-xs text-slate-500">Created {row.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · Attempts {row.attempts}</p>
                {row.error ? <p className="mt-2 break-words text-xs text-rose-700">{row.error}</p> : null}
                {!row.notification.user.emailVerifiedAt || row.notification.user.status !== "ACTIVE" ? <p className="mt-2 text-xs font-semibold text-amber-700">Recipient is not currently eligible for email delivery.</p> : null}
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{row.status}</span>
                {row.status === "FAILED" && row.attempts < 5 && row.notification.user.emailVerifiedAt && row.notification.user.status === "ACTIVE" ? (
                  <form action={retryNotificationEmailAction}>
                    <input type="hidden" name="deliveryId" value={row.id} />
                    <button type="submit" className="rounded-full bg-midnight px-4 py-2 text-xs font-bold text-white hover:bg-midnight/90">Queue retry</button>
                  </form>
                ) : null}
              </div>
            </div>
          </article>
        )) : <p className="rounded-2xl border border-dashed border-midnight/20 p-8 text-center text-sm text-slate-500">No email notification deliveries yet.</p>}
      </section>
    </main>
  );
}
