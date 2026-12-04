import { createHash } from "node:crypto";
import { PrismaClient, type AgencyMemberRole, type Role } from "@prisma/client";

if (process.env.CI !== "true" || !process.env.DATABASE_URL?.includes("climento_ci")) {
  throw new Error("E2E agency fixtures may only be seeded into the disposable climento_ci database.");
}

const prisma = new PrismaClient();
const projects = ["desktop", "mobile"] as const;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  for (const project of projects) {
    const ownerEmail = `e2e-agency-owner-${project}@climento.invalid`;
    const memberEmail = `e2e-agency-member-${project}@climento.invalid`;
    const slug = `e2e-agency-invitation-${project}`;
    const invitationToken = `e2e-agency-invite-${project}-${"A".repeat(32)}`;
    const sessionToken = `e2e-agency-session-${project}-${"S".repeat(32)}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const owner = await prisma.user.upsert({
      where: { email: ownerEmail },
      update: { role: "AGENCY_OWNER" as Role, status: "ACTIVE", emailVerifiedAt: now, deletedAt: null },
      create: { email: ownerEmail, name: "E2E Agency Owner", role: "AGENCY_OWNER", status: "ACTIVE", emailVerifiedAt: now },
      select: { id: true },
    });
    const member = await prisma.user.upsert({
      where: { email: memberEmail },
      update: { role: "AGENCY_MEMBER" as Role, status: "ACTIVE", emailVerifiedAt: now, deletedAt: null },
      create: { email: memberEmail, name: "E2E Agency Member", role: "AGENCY_MEMBER", status: "ACTIVE", emailVerifiedAt: now },
      select: { id: true },
    });
    const agency = await prisma.agency.upsert({
      where: { slug },
      update: { ownerId: owner.id, name: "E2E Invitation Agency", isActive: true },
      create: { ownerId: owner.id, name: "E2E Invitation Agency", slug },
      select: { id: true },
    });
    await prisma.agencyInvitation.upsert({
      where: { tokenHash: hash(invitationToken) },
      update: {
        agencyId: agency.id, email: memberEmail, role: "COORDINATOR" as AgencyMemberRole,
        permissions: [], status: "PENDING", invitedById: owner.id, expiresAt, acceptedAt: null,
      },
      create: {
        agencyId: agency.id, email: memberEmail, role: "COORDINATOR",
        permissions: [], tokenHash: hash(invitationToken), invitedById: owner.id, expiresAt,
      },
    });
    for (const state of ["REVOKED", "EXPIRED"] as const) {
      const boundaryToken = `e2e-agency-${state.toLowerCase()}-${project}-${"B".repeat(32)}`;
      await prisma.agencyInvitation.upsert({
        where: { tokenHash: hash(boundaryToken) },
        update: {
          agencyId: agency.id, email: memberEmail, role: "COORDINATOR" as AgencyMemberRole,
          permissions: [], status: state, invitedById: owner.id,
          expiresAt: state === "EXPIRED" ? new Date(now.getTime() - 60_000) : expiresAt,
          acceptedAt: null,
        },
        create: {
          agencyId: agency.id, email: memberEmail, role: "COORDINATOR",
          permissions: [], tokenHash: hash(boundaryToken), invitedById: owner.id,
          status: state, expiresAt: state === "EXPIRED" ? new Date(now.getTime() - 60_000) : expiresAt,
        },
      });
    }
    await prisma.session.upsert({
      where: { tokenHash: hash(sessionToken) },
      update: { userId: member.id, expiresAt, revokedAt: null, lastUsedAt: now },
      create: { userId: member.id, tokenHash: hash(sessionToken), expiresAt, lastUsedAt: now },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
