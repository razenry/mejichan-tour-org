#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL production backup with gzip compression, SHA-256 verification, and retention pruning.
BACKUP_DIR="${BACKUP_DIR:-./backups}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-uml-postgres}"
PG_USER="${POSTGRES_USER:-uma_league}"
PG_DB="${POSTGRES_DB:-uma_league_prod}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_FILE="${BACKUP_DIR}/${PG_DB}_${STAMP}.sql.gz"

echo "[backup] Starting backup of ${PG_DB} from container ${CONTAINER_NAME}..."
docker exec "$CONTAINER_NAME" pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-acl | gzip -9 > "$OUT_FILE"

if [ ! -s "$OUT_FILE" ]; then
  echo "[backup] ERROR: Backup file is empty!" >&2
  rm -f "$OUT_FILE"
  exit 1
fi

# Verify gzip integrity & record SHA-256 checksum
gzip -t "$OUT_FILE"
sha256sum "$OUT_FILE" > "${OUT_FILE}.sha256"

echo "[backup] Verified backup created: ${OUT_FILE}"
cat "${OUT_FILE}.sha256"

# Prune backups older than retention period
find "$BACKUP_DIR" -type f \( -name "${PG_DB}_*.sql.gz" -o -name "${PG_DB}_*.sql.gz.sha256" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[backup] Retention pruning complete (kept last ${RETENTION_DAYS} days)."
