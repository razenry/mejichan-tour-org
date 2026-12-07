#!/usr/bin/env bash
set -euo pipefail

# Safe PostgreSQL restore script with SHA-256 checksum verification.
if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz> [--yes]" >&2
  exit 1
fi

BACKUP_FILE="$1"
AUTO_YES="${2:-}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-uml-postgres}"
PG_USER="${POSTGRES_USER:-uma_league}"
PG_DB="${POSTGRES_DB:-uma_league_prod}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "[restore] ERROR: File not found: $BACKUP_FILE" >&2
  exit 1
fi

if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "[restore] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

gzip -t "$BACKUP_FILE"

if [ "$AUTO_YES" != "--yes" ]; then
  echo "WARNING: Restoring $BACKUP_FILE into database '$PG_DB' on container '$CONTAINER_NAME'."
  read -r -p "Type RESTORE to continue: " confirm
  if [ "$confirm" != "RESTORE" ]; then
    echo "[restore] Aborted."
    exit 1
  fi
fi

echo "[restore] Restoring database ${PG_DB}..."
gunzip -c "$BACKUP_FILE" | docker exec -i "$CONTAINER_NAME" psql -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$PG_DB"
echo "[restore] Restore completed cleanly."
