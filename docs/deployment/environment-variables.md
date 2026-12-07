# Environment Variables Reference

Salin `.env.example` menjadi `.env.production`. Jangan gunakan kredensial development di server production.

## Cara Membuat Secret Acak yang Aman
```bash
openssl rand -base64 32
```

## Daftar Variabel Wajib

| Grup | Variabel | Wajib | Keterangan |
|---|---|---|---|
| App & Domain | `NODE_ENV` | Ya | Set `production` |
| App & Domain | `APP_DOMAIN` | Ya | Domain publik tanpa skema (mis. `league.example.com`) |
| App & Domain | `APP_URL` / `NEXT_PUBLIC_APP_URL` | Ya | URL lengkap HTTPS (mis. `https://league.example.com`) |
| App & Domain | `COOKIE_SECURE` | Ya | Set `true` saat HTTPS aktif |
| Database | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Ya | Kredensial unik PostgreSQL 17 |
| Database | `DATABASE_URL` | Ya | Connection string PostgreSQL |
| Redis | `REDIS_PASSWORD`, `REDIS_URL` | Ya | Kredensial Redis 7 untuk rate-limit & pub/sub |
| Auth | `SESSION_SECRET` | Ya | Minimal 32 karakter acak untuk penandatanganan sesi |
| Auth | `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD` | Awal | Akun Super Admin pertama saat `migrate` |
| Auth | `OPERATOR_PASSWORD`, `OPERATOR_SESSION_SECRET` | Opsional | Kompatibilitas legacy operator session |
| Email | `SMTP_FROM`, `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET` | Opsional | Pengiriman email verifikasi & reset password |
| Telemetry | `BRIDGE_INGEST_TOKEN` | Ya | Token cadangan Super Admin (user biasa memakai Personal Bridge Token) |
| Backup | `BACKUP_RETENTION_DAYS` | Opsional | Default `14` hari |
