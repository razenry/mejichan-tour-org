# Uma Musume League — Production Multi-Tenant Broadcast & Tournament Platform

Platform manajemen turnamen, kontrol siaran OBS realtime, pelacakan posisi live berbasis telemetry **Hachimi-Edge / REA**, dokumentasi hasil pertandingan (PDF), serta **Windows Integration Installer** untuk komunitas dan penyelenggara turnamen Umamusume: Pretty Derby.

## Fitur Utama
- **Multi-User & Isolasi Workspace:** Setiap akun (`USER` / `SUPER_ADMIN`) memiliki turnamen, peserta, konfigurasi overlay/OBS/Hachimi, dan Personal Bridge Token terpisah.
- **Keamanan Production:** Password hashing **Argon2id**, DB-backed `HttpOnly` session cookies, proteksi brute-force & rate limiting (Redis + memory fallback), CSRF origin check, proteksi anti-IDOR di seluruh API, per-tournament Overlay Access Key (`?key=...`), dan Security Audit Log.
- **Live Race Overlay (1–18 Peserta):** Dual layout (**Roster Layout** + **Real-Time Position Board** 1 kolom / 2 kolom seimbang), animasi GPU 2D smooth, indikator status Uma berprioritas + legenda bahasa Indonesia, serta deteksi `STALE`/`DISC`.
- **Manual Result Recording & PDF Export:** Pencatatan hasil pertandingan manual oleh panitia dengan referensi telemetry read-only dan ekspor PDF A4.
- **Windows Executable Installer:** `UmaMusumeIntegrationInstaller.exe` (Go native Win32 GUI) dengan auto-deteksi game Steam, cek VC++ x64, verifikasi SHA-256, backup, rollback, Repair, dan Uninstall aman.

## Menjalankan Langsung dengan Docker (1 Perintah — All-in-One)
Seluruh komponen (**Network terisolasi `uml-network`**, **PostgreSQL 17**, **Redis 7**, **Auto-Migration + Bootstrap Super Admin**, dan **Next.js Standalone App**) sudah dibungkus rapi di [`docker-compose.yml`](docker-compose.yml):
```bash
docker compose up -d --build
```
Akses aplikasi di `http://127.0.0.1:3000/login` (default bootstrap Super Admin lokal: `superadmin` / `AdminOjolCup2026!`).

## Deployment Production VPS (Docker + Domain + Auto-HTTPS Caddy)
```bash
cp .env.example .env.production
# Isi seluruh secret unik di .env.production (openssl rand -base64 32)
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## Dokumentasi Resmi
- **Server Installation Guide:** [`docs/installation/server-installation.md`](docs/installation/server-installation.md)
- **Client Installation Guide (Windows):** [`docs/installation/client-installation.md`](docs/installation/client-installation.md)
- **Official Manual Book (11 Bab):** [`docs/user-manual/manual-book.md`](docs/user-manual/manual-book.md)
- **Production Deployment & Backup:** [`docs/deployment/production-setup.md`](docs/deployment/production-setup.md) · [`docs/deployment/database-backup.md`](docs/deployment/database-backup.md)
- **Security & Multi-Tenant Architecture:** [`docs/security/security-checklist.md`](docs/security/security-checklist.md) · [`docs/architecture/multi-tenant.md`](docs/architecture/multi-tenant.md)
- **Production Go-Live Checklist:** [`PRODUCTION_CHECKLIST.md`](PRODUCTION_CHECKLIST.md)
