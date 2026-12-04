"use client";

import { useActionState } from "react";
import { AGENCY_PERMISSIONS } from "@/lib/permissions";
import { initialFormState } from "@/features/auth/form-state";
import { createAgencyInvitationAction, revokeAgencyInvitationAction, updateAgencyMemberAction } from "@/features/agencies/team-actions";

type Member = { id: string; role: string; status: string; title: string | null; name: string; email: string; permissions: string[] };
type Invitation = { id: string; email: string; role: string; expiresAt: Date };

const roles = ["MANAGER", "COORDINATOR", "PHOTOGRAPHER", "VIDEOGRAPHER", "EDITOR"];
const permissionLabels: Record<string, string> = {
  "agency.profile.edit": "Edit agency profile",
  "agency.team.manage": "Manage team",
  "agency.services.manage": "Manage services",
  "agency.portfolio.manage": "Manage portfolio",
  "agency.bookings.view": "View bookings",
  "agency.bookings.assign": "Assign bookings",
  "agency.projects.manage": "Manage projects",
  "agency.earnings.view": "View earnings",
  "agency.analytics.view": "View analytics",
};

function InviteForm() {
  const [state, action, pending] = useActionState(createAgencyInvitationAction, initialFormState);
  return <form action={action} className="mt-5 grid gap-3 sm:grid-cols-[1fr_190px_auto]">
    <div><label htmlFor="team-invite-email" className="text-xs font-semibold text-slate-600">Existing team-member account email</label><input id="team-invite-email" name="email" type="email" required placeholder="teammate@example.com" className="mt-1 min-h-11 w-full rounded-xl border border-midnight/15 px-3 text-sm outline-none focus:border-peach-deep" />{state.fieldErrors?.email ? <p className="mt-1 text-xs text-rose-700">{state.fieldErrors.email}</p> : null}</div>
    <div><label htmlFor="team-invite-role" className="text-xs font-semibold text-slate-600">Team role</label><select id="team-invite-role" name="role" defaultValue="COORDINATOR" className="mt-1 min-h-11 w-full rounded-xl border border-midnight/15 bg-white px-3 text-sm"><option value="MANAGER">Manager</option><option value="COORDINATOR">Coordinator</option><option value="PHOTOGRAPHER">Photographer</option><option value="VIDEOGRAPHER">Videographer</option><option value="EDITOR">Editor</option></select></div>
    <button disabled={pending} className="self-end min-h-11 rounded-full bg-midnight px-5 text-sm font-bold text-white disabled:opacity-60">{pending ? "Creating..." : "Create invite link"}</button>
    {state.error ? <p role="alert" className="text-sm text-rose-700 sm:col-span-3">{state.error}</p> : null}
    {state.success ? <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 sm:col-span-3"><p>{state.success}</p>{state.values?.invitationUrl ? <div className="mt-2 flex flex-wrap items-center gap-2"><input readOnly value={state.values.invitationUrl} className="min-h-10 min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-2 text-xs text-slate-700" /><button type="button" onClick={() => navigator.clipboard.writeText(state.values?.invitationUrl ?? "")} className="rounded-full border border-emerald-300 px-4 py-2 text-xs font-bold">Copy link</button></div> : null}</div> : null}
  </form>;
}

function MemberEditor({ member }: { member: Member }) {
  const [state, action, pending] = useActionState(updateAgencyMemberAction, initialFormState);
  const role = member.role;
  return <form action={action} className="rounded-xl border border-midnight/10 p-4">
    <input type="hidden" name="memberId" value={member.id} />
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-midnight">{member.name}</p><p className="text-xs text-slate-500">{member.email}</p></div><span className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold">{member.status.toLowerCase()}</span></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600">Role<select name="role" defaultValue={role} className="mt-1 min-h-10 w-full rounded-lg border border-midnight/15 bg-white px-2 text-sm">{roles.map((item) => <option key={item} value={item}>{item.toLowerCase()}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Membership status<select name="status" defaultValue={member.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE"} className="mt-1 min-h-10 w-full rounded-lg border border-midnight/15 bg-white px-2 text-sm"><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option></select></label>
    </div>
    <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">Permissions</p>
    <div className="mt-2 grid gap-2 sm:grid-cols-2">{AGENCY_PERMISSIONS.map((permission) => <label key={permission} className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" name="permissions" value={permission} defaultChecked={member.permissions.includes(permission)} className="h-4 w-4 accent-slate-900" />{permissionLabels[permission]}</label>)}</div>
    {state.error ? <p role="alert" className="mt-3 text-xs text-rose-700">{state.error}</p> : null}{state.success ? <p role="status" className="mt-3 text-xs text-emerald-700">{state.success}</p> : null}
    <button disabled={pending} className="mt-4 min-h-10 rounded-full border border-midnight/20 px-5 text-xs font-bold text-midnight disabled:opacity-60">{pending ? "Saving..." : "Save member access"}</button>
  </form>;
}

function RevokeInvitationForm({ invitationId }: { invitationId: string }) {
  const [state, action, pending] = useActionState(revokeAgencyInvitationAction, initialFormState);
  return <form action={action} className="flex items-center gap-3"><input type="hidden" name="invitationId" value={invitationId} /><button disabled={pending} className="text-xs font-bold text-rose-700 underline underline-offset-2 disabled:opacity-50">{pending ? "Revoking..." : "Revoke"}</button>{state.error ? <span role="alert" className="text-xs text-rose-700">{state.error}</span> : null}{state.success ? <span role="status" className="text-xs text-emerald-700">{state.success}</span> : null}</form>;
}

export function AgencyTeamManager({ isOwner, members, invitations }: { isOwner: boolean; members: Member[]; invitations: Invitation[] }) {
  return <div className="space-y-6">
    {isOwner ? <InviteForm /> : null}
    {isOwner ? <div className="space-y-3">{members.filter((member) => member.role !== "OWNER").map((member) => <MemberEditor key={member.id} member={member} />)}</div> : <p className="text-sm text-slate-600">Only the agency owner can manage team access.</p>}
    {invitations.length ? <div className="space-y-3"><h3 className="text-sm font-bold text-midnight">Pending invitations</h3>{invitations.map((invitation) => <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ivory p-3"><div><p className="text-sm font-semibold text-midnight">{invitation.email}</p><p className="text-xs text-slate-500">{invitation.role.toLowerCase()} · expires {new Date(invitation.expiresAt).toLocaleDateString("en-IN")}</p></div><RevokeInvitationForm invitationId={invitation.id} /></div>)}</div> : null}
  </div>;
}
