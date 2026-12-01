/**
 * Creates the first administrator. There is deliberately no default admin and no admin sign-up page.
 *
 *   PowerShell:
 *     $env:CLIMENTO_ADMIN_PASSWORD = "choose-a-long-password-123"
 *     npm run admin:create -- --email you@example.com --name "Your Name"
 *     Remove-Item Env:\CLIMENTO_ADMIN_PASSWORD
 *
 * Options: --role SUPER_ADMIN (default) or ADMIN. The password is read from the environment so it never
 * appears in the command history or on screen. An existing account is never changed.
 */
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

async function main(): Promise<void> {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const role = (arg("role") ?? "SUPER_ADMIN").toUpperCase();
  const password = process.env.CLIMENTO_ADMIN_PASSWORD;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("Give a valid email: --email you@example.com");
  if (!name || name.length < 2) fail('Give a name: --name "Your Name"');
  if (role !== "SUPER_ADMIN" && role !== "ADMIN") fail("--role must be SUPER_ADMIN or ADMIN");
  if (!password) fail("Set the password first:  $env:CLIMENTO_ADMIN_PASSWORD = \"...\"");
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    fail("The admin password needs at least 12 characters, with letters and numbers.");
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) fail(`An account with ${email} already exists. Nothing was changed.`);

  await prisma.user.create({
    data: {
      email,
      name,
      role,
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
      passwordHash: await hashPassword(password),
    },
  });
  console.log(`\nCreated ${role} account for ${email}. You can log in at /login.\n`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
