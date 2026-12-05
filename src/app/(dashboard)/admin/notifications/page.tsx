import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { retryNotificationDeliveryAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [rows, counts] = await Promise.all([
    prisma.notificationDelivery.findMany({
      where: { channel: { in: ["EMAIL", "SMS", "WHATSAPP"] } },
      orderBy: { createdAt: "desc" }, take: 150,
      select: {
        id: true, channel: true, status: true, attempts: true, error: true, createdAt: true, sentAt: true,
        notification: { select: { title: true, user: { select: {
          name: true, email: true, phone: true, emailVerifiedAt: true, phoneVerifiedAt: true,
          smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, status: true,
        } } } },
      },
    }),
    prisma.notificationDelivery.groupBy({ where: { channel: { in: ["EMAIL", "SMS", "WHATSAPP"] } }, by: ["channel", "status"], _count: { _all: true } }),
  ]);
  const countFor = (channel: string, status: string) => counts.find((item) => item.channel === channel && item.status === status)?._count._all ?? 0;
  const channels = ["EMAIL", "SMS", "WHATSAPP"] as const;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Operations</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-midnight">Notification delivery queue</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review queued, sent, skipped and failed email, SMS and WhatsApp deliveries. Retrying a failed delivery queues it for the scheduled worker; it does not send immediately.</p>
      <section className="mt-6 grid gap-4 md:grid-cols-3">
        {channels.map((channel) => <article key={channel} className="rounded-2xl border border-midnight/10 bg-white p-4">
          <h2 className="font-bold text-midnight">{channel}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {["QUEUED", "PROCESSING", "SENT", "FAILED", "SKIPPED"].map((status) => <p key={status} className="rounded-lg bg-ivory p-2 text-slate-600">{status}<strong className="block pt-1 text-lg text-midnight">{countFor(channel, status)}</strong></p>)}
          </div>
        </article>)}
      </section>
      <section className="mt-8 space-y-3">
        {rows.length ? rows.map((row) => {
          const recipient = row.notification.user;
          const destination = row.channel === "EMAIL" ? recipient.email : recipient.phone ? "••••" + recipient.phone.slice(-4) : "No phone";
          const eligible = recipient.status === "ACTIVE" && (row.channel === "EMAIL" ? Boolean(recipient.emailVerifiedAt) : row.channel === "SMS" ? Boolean(recipient.phoneVerifiedAt && recipient.smsNotificationsEnabled) : Boolean(recipient.phoneVerifiedAt && recipient.whatsappNotificationsEnabled));
          return <article key={row.id} className="rounded-2xl border border-midnight/10 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="font-bold text-midnight">{row.notification.title}</h2><p className="mt-1 text-sm text-slate-600">{recipient.name} · {destination}</p><p className="mt-1 text-xs text-slate-500">{row.channel} · Created {row.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · Attempts {row.attempts}</p>{row.error ? <p className="mt-2 break-words text-xs text-rose-700">{row.error}</p> : null}{!eligible ? <p className="mt-2 text-xs font-semibold text-amber-700">Recipient is not currently eligible for this channel.</p> : null}</div>
              <div className="flex items-center gap-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{row.status}</span>{row.status === "FAILED" && row.attempts < 5 && eligible ? <form action={retryNotificationDeliveryAction}><input type="hidden" name="deliveryId" value={row.id}/><button type="submit" className="rounded-full bg-midnight px-4 py-2 text-xs font-bold text-white hover:bg-midnight/90">Queue retry</button></form> : null}</div>
            </div>
          </article>;
        }) : <p className="rounded-2xl border border-dashed border-midnight/20 p-8 text-center text-sm text-slate-500">No notification deliveries yet.</p>}
      </section>
    </main>
  );
}
