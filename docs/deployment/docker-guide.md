# Docker Production Guide

## Multi-Stage Dockerfile
`Dockerfile` menggunakan 3 tahap build terisolasi:
1. **`deps` (`node:22-alpine`)**: menjalankan `npm ci` dengan cache layer optimal.
2. **`builder`**: menjalankan `npx prisma generate` dan `npm run build` (`output: "standalone"`).
3. **`runner`**: menyalin hanya `.next/standalone`, `.next/static`, `public`, dan Prisma engine, berjalan sebagai non-root user `nextjs:nodejs` (UID/GID 1001) dengan `HEALTHCHECK` ke `/api/health`.

> File `.env*` dikecualikan melalui `.dockerignore` sehingga tidak pernah tertanam di image Docker.

## Perintah Operasional Harian
```bash
# Build & jalankan seluruh stack production
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build

# Lihat status & healthcheck container
docker compose -f docker-compose.prod.yml ps

# Lihat log real-time aplikasi & proxy
docker compose -f docker-compose.prod.yml logs -f app caddy

# Jalankan migrasi & backfill multi-user secara aman
docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate

# Restart zero-data-loss
docker compose -f docker-compose.prod.yml restart app
```

## Persistent Volumes
- `postgres_data` — Data PostgreSQL 17
- `redis_data` — AOF Redis 7
- `caddy_data` & `caddy_config` — Sertifikat TLS Let's Encrypt
- `app_uploads` — Penyimpanan aset aplikasi
