import { createHash } from "node:crypto";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL must be set.");
  process.exit(1);
}
const directory = resolve(process.env.BACKUP_DIR || "./backups");
await mkdir(directory, { recursive: true, mode: 0o700 });
const timestamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const output = resolve(directory, `climento-${timestamp}.dump`);
const result = spawnSync("pg_dump", ["--dbname", databaseUrl, "--format=custom", "--no-owner", "--no-acl", "--file", output], {
  stdio: "inherit",
  windowsHide: true,
});
if (result.error) {
  console.error(`Could not start pg_dump: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) process.exit(result.status || 1);
await chmod(output, 0o600);
const { readFile } = await import("node:fs/promises");
const digest = createHash("sha256").update(await readFile(output)).digest("hex");
const checksumFile = `${output}.sha256`;
await writeFile(checksumFile, `${digest}  ${output.split(/[\\/]/).pop()}\n`, { mode: 0o600 });
await chmod(checksumFile, 0o600);
console.log(`Backup created: ${output}`);
console.log("Copy it to encrypted storage outside this server and test restoration regularly.");
