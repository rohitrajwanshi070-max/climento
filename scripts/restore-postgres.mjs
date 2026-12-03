import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL;
const backupFile = process.env.BACKUP_FILE ? resolve(process.env.BACKUP_FILE) : "";
if (!databaseUrl) {
  console.error("DATABASE_URL must be set.");
  process.exit(1);
}
if (!backupFile) {
  console.error("Set BACKUP_FILE to the exact custom-format dump file.");
  process.exit(1);
}
if (process.env.CONFIRM_RESTORE !== "YES") {
  console.error("Refusing destructive restore. Set CONFIRM_RESTORE=YES only after confirming the target database.");
  process.exit(1);
}
try {
  await access(backupFile);
} catch {
  console.error(`Backup file not found: ${backupFile}`);
  process.exit(1);
}
console.warn("WARNING: this replaces objects in the database selected by DATABASE_URL.");
const result = spawnSync("pg_restore", ["--dbname", databaseUrl, "--clean", "--if-exists", "--no-owner", "--no-acl", "--exit-on-error", backupFile], {
  stdio: "inherit",
  windowsHide: true,
});
if (result.error) {
  console.error(`Could not start pg_restore: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status || 1);
console.log("Restore completed. Check Prisma migration status and smoke-test before reopening traffic.");
