#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

: "${DATABASE_URL:?DATABASE_URL must be set}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$BACKUP_DIR/climento-$timestamp.dump"

command -v pg_dump >/dev/null 2>&1 || { echo "pg_dump is required (install PostgreSQL client tools)." >&2; exit 1; }
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --no-acl --file="$output"
chmod 600 "$output"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$output" > "$output.sha256"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "$output" > "$output.sha256"
fi
chmod 600 "$output.sha256" 2>/dev/null || true
echo "Backup created: $output"
echo "Store a copy outside this server and test restoration regularly."
