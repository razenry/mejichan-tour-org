# Server Installation Guide (VPS Production — Ubuntu 22.04 / 24.04)

Panduan lengkap instalasi aplikasi **Uma Musume League** dari VPS kosong hingga siap produksi dengan HTTPS, PostgreSQL, Redis, backup otomatis, dan isolasi multi-user.

---

## 1. Persyaratan Server
- VPS Linux 64-bit (Ubuntu 22.04 LTS / 24.04 LTS), minimal 2 vCPU, 2 GB RAM (4 GB disarankan), 25 GB SSD.
- Domain publik (mis. `league.example.com`) dengan akses pengelolaan DNS.
- Akses SSH (user non-root dengan `sudo`).

## 2. Persiapan VPS & Firewall
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl gnupg git ufw
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
```

## 3. Instalasi Docker
```bash
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
newgrp docker
```

## 4. Verifikasi Docker Compose
```bash
docker --version
docker compose version
```

## 5. Clone Repository
```bash
sudo mkdir -p /opt/uma-league && sudo chown "$USER:$USER" /opt/uma-league
git clone <REPOSITORY_URL> /opt/uma-league
cd /opt/uma-league
```

## 6. Konfigurasi Environment Production
```bash
cp .env.example .env.production
chmod 600 .env.production
```
Generate secret acak unik untuk `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `SESSION_SECRET`, `OPERATOR_PASSWORD`, dan `BRIDGE_INGEST_TOKEN`:
```bash
openssl rand -base64 32
```
Edit `.env.production` dengan `nano .env.production` dan pastikan `APP_DOMAIN`, `APP_URL`, `NEXT_PUBLIC_APP_URL`, serta `BOOTSTRAP_ADMIN_*` sudah diisi.

## 7. Konfigurasi Database & Redis
Container `postgres` (`postgres:17-alpine`) dan `redis` (`redis:7-alpine`) berjalan di jaringan internal Docker (`internal`) sehingga port database **tidak terekspos ke internet publik**.

## 8. Menjalankan Migration & Bootstrap Super Admin
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d postgres redis
docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate
```
Perintah ini mendorong schema Prisma secara aman, membuat akun `SUPER_ADMIN` pertama, menyetel `SystemSetting`, dan membuat `overlayAccessKey` untuk turnamen yang ada.

## 9. Menjalankan Aplikasi Production
```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## 10. Konfigurasi Domain & DNS
Pada panel DNS domain Anda, tambahkan **A Record**:
- Host: `league` (atau `@`)
- Value: `<IP_PUBLIK_VPS>`
- TTL: `300`

## 11. Konfigurasi HTTPS (Otomatis via Caddy)
Caddy membaca `deploy/Caddyfile` dan secara otomatis menerbitkan sertifikat TLS Let's Encrypt serta mengalihkan seluruh trafik port `80` ke `443`.

## 12. Konfigurasi WebSocket / SSE Realtime
`deploy/Caddyfile` sudah memasang `flush_interval -1` pada rute `/api/realtime*` sehingga stream Server-Sent Events (SSE) untuk OBS Browser Source tidak tertahan buffer proxy.

## 13. Verifikasi Akun Administrator
1. Buka `https://league.example.com/login`.
2. Masuk menggunakan `BOOTSTRAP_ADMIN_USERNAME` dan `BOOTSTRAP_ADMIN_PASSWORD` dari `.env.production`.
3. Buka menu **Super Admin** (`/admin/users`) untuk mengatur mode registrasi (`OPEN` / `INVITE_ONLY` / `ADMIN_ONLY`), membuat akun client, atau membuat kode undangan.

## 14. Verifikasi Deployment
```bash
docker compose -f docker-compose.prod.yml ps
curl -fsS https://league.example.com/api/health
curl -fsS https://league.example.com/api/installer/manifest
```
Pastikan `/api/health` mengembalikan `{"ok":true,"status":"healthy",...}`.

## 15. Backup Database
```bash
chmod +x scripts/backup-db.sh scripts/restore-db.sh
./scripts/backup-db.sh
```
Pasang cron harian (lihat [`docs/deployment/database-backup.md`](../deployment/database-backup.md)).

## 16. Restore Database
```bash
./scripts/restore-db.sh ./backups/<nama_file_backup>.sql.gz
```

## 17. Update Aplikasi (Zero-Data-Loss)
```bash
cd /opt/uma-league
./scripts/backup-db.sh
git pull
docker compose -f docker-compose.prod.yml --env-file .env.production --profile tools run --rm migrate
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## 18. Troubleshooting
Lihat tabel lengkap di [`docs/deployment/troubleshooting.md`](../deployment/troubleshooting.md).
