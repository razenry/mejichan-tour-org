# Production Go-Live Checklist

Centang seluruh item sebelum membuka akses publik di VPS production:

## 1. Environment & Secrets
- [ ] `.env.production` dibuat dari `.env.example` dengan izin `chmod 600`.
- [ ] Seluruh secret (`POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `SESSION_SECRET`, `OPERATOR_PASSWORD`, `BRIDGE_INGEST_TOKEN`) dibuat acak unik (`openssl rand -base64 32`).
- [ ] `NODE_ENV=production` dan `COOKIE_SECURE=true` aktif.
- [ ] `ALLOW_DEV_NO_AUTH` **TIDAK** disetel.

## 2. Database & Migration
- [ ] Backup penuh dijalankan sebelum migrasi (`./scripts/backup-db.sh`).
- [ ] `docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate` berhasil tanpa error.
- [ ] Akun `SUPER_ADMIN` berhasil login dan password bootstrap sudah diganti jika perlu.
- [ ] Cron backup harian aktif dan telah diuji restore sekali pada DB staging.

## 3. Keamanan & Isolasi Multi-User
- [ ] Login rate limit (`429`) terverifikasi.
- [ ] Uji lintas tenant: User B mendapat `403` saat mengakses turnamen, overlay tanpa key, SSE, dan ingest bridge User A.
- [ ] Mode registrasi (`OPEN` / `INVITE_ONLY` / `ADMIN_ONLY`) di `/admin/users` sesuai kebijakan penyelenggara.
- [ ] HTTPS aktif via Caddy dengan redirect 80→443 dan header `Strict-Transport-Security`.

## 4. Client & OBS Verification
- [ ] `/api/health` mengembalikan `200 OK`.
- [ ] `/api/installer/manifest` mengembalikan versi & SHA-256 yang sesuai dengan `UmaMusumeIntegrationInstaller.exe`.
- [ ] OBS Browser Source memuat `/overlay/<id>/live?key=<overlayAccessKey>` secara real-time melalui HTTPS SSE tanpa delay.
