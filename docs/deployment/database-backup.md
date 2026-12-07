# Database Migration, Backup & Restore Guide

## 1. Migration Aman di Production
> **PERINGATAN:** Selalu jalankan backup penuh sebelum menjalankan migrasi di server production.

```bash
# 1. Backup terlebih dahulu
./scripts/backup-db.sh

# 2. Jalankan migrasi & backfill non-destruktif
docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate
```

## 2. Backup Otomatis & Retensi
Skrip `scripts/backup-db.sh` (Linux VPS) dan `scripts/backup-db.ps1` (Windows):
- Menjalankan `pg_dump --no-owner --no-acl` dan mengompresi hasil ke `.sql.gz`.
- Memverifikasi integritas arsip gzip (`gzip -t`) dan menghasilkan file checksum `.sha256`.
- Menghapus backup lama secara otomatis sesuai `BACKUP_RETENTION_DAYS` (default 14 hari).

### Jadwal Cron Harian (02:00 UTC)
```bash
crontab -e
# Tambahkan baris berikut:
0 2 * * * cd /opt/uma-league && POSTGRES_CONTAINER=uml-postgres POSTGRES_USER=uma_league POSTGRES_DB=uma_league_prod ./scripts/backup-db.sh >> /var/log/uml-backup.log 2>&1
```

## 3. Restore & Verifikasi Pemulihan
```bash
# Restore interaktif (memverifikasi SHA-256 & meminta konfirmasi "RESTORE")
./scripts/restore-db.sh ./backups/uma_league_prod_20261207T020000Z.sql.gz

# Verifikasi kesehatan setelah restore
curl -fsS https://DOMAIN_ANDA/api/health
```
