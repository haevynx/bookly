#!/usr/bin/env bash
set -euo pipefail

# Daily compressed PostgreSQL backup with 14-day retention
# Usage: ./infrastructure/scripts/backup-postgres.sh [backup_dir]
# Cron example (02:30 daily):
#   30 2 * * * /srv/bookly/infrastructure/scripts/backup-postgres.sh /var/backups/bookly

BACKUP_DIR="${1:-./backups}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-bookly-prod-postgres}"
DB_USER="${POSTGRES_USER:-bookly}"
DB_NAME="${POSTGRES_DB:-bookly_prod}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

echo "[Bookly Backup] Dumping PostgreSQL database '${DB_NAME}' -> ${OUT_FILE}"
docker exec "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" --no-owner --no-acl | gzip -9 > "$OUT_FILE"

echo "[Bookly Backup] Pruning backups older than ${RETENTION_DAYS} days"
find "$BACKUP_DIR" -type f -name "${DB_NAME}_*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "[Bookly Backup] Completed: $(ls -lh "$OUT_FILE" | awk '{print $5}')"
