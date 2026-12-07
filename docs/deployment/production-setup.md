# Production Setup Guide — Uma Musume League

Panduan ringkas arsitektur dan persiapan environment production di VPS Linux (Ubuntu 22.04/24.04 LTS).

## 1. Spesifikasi Minimum VPS
- **CPU:** 2 vCPU (4 vCPU disarankan untuk 20+ workspace aktif simultan)
- **RAM:** 2 GB minimum (4 GB disarankan)
- **Storage:** 25 GB SSD (termasuk volume PostgreSQL, Redis, dan arsip backup)
- **OS:** Ubuntu 22.04 LTS / 24.04 LTS / Debian 12
- **Ports Terbuka:** `80/tcp` (HTTP redirect & ACME), `443/tcp` & `443/udp` (HTTPS/HTTP3), `22/tcp` (SSH)

## 2. Arsitektur Layanan Production
Stack production (`docker-compose.prod.yml`) terdiri atas 4 container minimal yang saling terisolasi di jaringan internal Docker:
1. **`caddy` (`caddy:2-alpine`)** — Reverse proxy publik, auto-TLS Let's Encrypt, HTTP→HTTPS redirect, security headers, dan streaming SSE tanpa buffering (`flush_interval -1`).
2. **`app` (Next.js 16 Standalone, non-root `nextjs`)** — Aplikasi dashboard multi-user, API, OBS Overlay, dan SSE realtime hub.
3. **`postgres` (`postgres:17-alpine`)** — Database relasional utama dengan volume persisten `postgres_data`.
4. **`redis` (`redis:7-alpine`)** — Penyimpanan rate limiting login dan pub/sub realtime lintas-instance.

## 3. Ringkasan Deployment Cepat
```bash
git clone <REPO_URL> uma-league && cd uma-league
cp .env.example .env.production
# Edit .env.production dan isi seluruh secret unik (openssl rand -base64 32)
docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
curl -fsS https://DOMAIN_ANDA/api/health
```

Lihat panduan langkah demi langkah lengkap di [`docs/installation/server-installation.md`](../installation/server-installation.md).
