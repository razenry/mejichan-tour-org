# Panduan Deploy Production di Dokploy (All-in-One Docker Compose)

Panduan ini menggunakan **`docker-compose.dokploy.yml`** yang membungkus **PostgreSQL 17**, **Redis 7**, **Auto-Migration + Bootstrap Super Admin**, dan **Next.js App (Standalone)** dalam 1 service **Compose** di Dokploy — tanpa bentrok port dengan Traefik bawaan Dokploy dan jauh lebih cepat dibanding Railpack.

---

## Prasyarat
- VPS sudah terpasang **Dokploy**.
- Domain (mis. `razenry-test.my.id`) sudah memiliki **DNS A Record** mengarah ke **IP publik VPS** Anda.
  - *Catatan Cloudflare:* Saat pertama kali menerbitkan SSL Let's Encrypt, ubah status proxy ke **DNS Only (awan abu-abu)** terlebih dahulu (atau gunakan SSL mode **Full (Strict)** setelah sertifikat terbit).

---

## Langkah 1 — Hapus / Nonaktifkan Application Railpack Lama (Jika Ada)
Jika sebelumnya Anda sudah membuat Application bertipe Railpack dengan domain `razenry-test.my.id`:
- Lepas domain dari service Railpack lama tersebut (atau hapus service Railpack lama) agar tidak bentrok rute domain di Traefik.

---

## Langkah 2 — Buat Service `Compose` Baru di Dokploy
1. Buka dashboard **Dokploy** → pilih/buat **Project** (mis. `Uma Musume League`).
2. Klik **Create Service** → pilih **Compose** *(bukan Application)*.
3. Beri nama mis. `uma-league-prod` → klik **Create**.
4. Pada tab **General**:
   - **Provider:** `GitHub` (atau `Git`)
   - **Repository:** `https://github.com/razenry/mejichan-tour-org.git`
   - **Branch:** `production`
   - **Compose Path:** `./docker-compose.dokploy.yml`
   - **Compose Type:** `Docker Compose`
   - Klik **Save**.

---

## Langkah 3 — Isi Environment Variables
Buka tab **Environment** pada service Compose tersebut, lalu tempel konfigurasi berikut (ganti semua nilai rahasia dengan password/token acak buatan Anda sendiri):

```env
# URL Domain Production (wajib pakai https://)
APP_URL=https://razenry-test.my.id
COOKIE_SECURE=true

# PostgreSQL (terisolasi di network internal)
POSTGRES_USER=uma_league
POSTGRES_PASSWORD=GANTI_PASSWORD_POSTGRES_KUAT_2026
POSTGRES_DB=uma_league_prod

# Redis (terisolasi di network internal)
REDIS_PASSWORD=GANTI_PASSWORD_REDIS_KUAT_2026

# Keamanan Sesi & Token (minimal 32 karakter acak)
SESSION_SECRET=GANTI_DENGAN_64_KARAKTER_ACAK_YANG_AMAN_UNTUK_SESSION_2026
BRIDGE_INGEST_TOKEN=GANTI_DENGAN_TOKEN_GLOBAL_BRIDGE_ACAK_2026

# Akun Super Admin Awal (dibuat otomatis saat deploy pertama)
BOOTSTRAP_ADMIN_USERNAME=superadmin
BOOTSTRAP_ADMIN_EMAIL=admin@razenry-test.my.id
BOOTSTRAP_ADMIN_PASSWORD=GANTI_PASSWORD_SUPERADMIN_MIN10KARAKTER!

# Opsional: Email pengirim notifikasi
SMTP_FROM=noreply@razenry-test.my.id
LOG_LEVEL=info
```

Klik **Save** setelah menempelkan variabel di atas.

> **Tips membuat `SESSION_SECRET` aman:** di terminal mana saja jalankan `openssl rand -hex 32` atau di PowerShell: `[guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")`.

---

## Langkah 4 — Hubungkan Domain + Aktifkan HTTPS
1. Buka tab **Domains** pada service Compose tersebut → klik **Add Domain**.
2. Isi persis seperti berikut:
   - **Service Name:** `app` *(pilih container `app`, JANGAN `postgres`/`redis`/`migrate`)*
   - **Host:** `razenry-test.my.id` *(tanpa `https://` dan tanpa `/` di belakang)*
   - **Path:** `/`
   - **Internal Path:** `/`
   - **Container Port:** `3000`
   - **HTTPS:** **ON (Aktif / Geser ke kanan!)**
   - **Certificate Provider:** `Let's Encrypt`
3. Klik **Create / Update**.

---

## Langkah 5 — Deploy & Verifikasi
1. Kembali ke tab **General** → klik **Deploy**.
2. Tunggu proses build Dockerfile selesai (~1–2 menit). Urutan otomatis yang akan berjalan:
   - `postgres` & `redis` menyala dan mencapai status `healthy`.
   - `migrate` otomatis menjalankan `prisma db push` dan membuat akun `superadmin`, lalu selesai dengan `Exited (0)`.
   - `app` menyala di port internal `3000` dan langsung terhubung ke Traefik HTTPS.
3. Verifikasi kesehatan server di browser:
   - Buka `https://razenry-test.my.id/api/health` → harus mengembalikan:
     ```json
     {"ok":true,"status":"healthy","timestamp":"..."}
     ```
   - Buka `https://razenry-test.my.id/login` → login dengan akun `BOOTSTRAP_ADMIN_USERNAME` & `BOOTSTRAP_ADMIN_PASSWORD` yang Anda isi di Langkah 3.

---

## Langkah 6 — Koneksi Client Game (Mejichan URL + Token)
Setelah server online di `https://razenry-test.my.id`:
1. Client cukup login ke akunnya masing-masing → buka **Workspace Settings** (`/admin/settings`).
2. Unduh **UmaMusumeIntegrationInstaller.exe** v1.1.0 → jalankan → klik **Install** (atau **Repair**).
3. Di `/admin/settings` bagian **Koneksi Langsung Mejichan (URL + Token)**:
   - Salin **Bridge URL**: `https://razenry-test.my.id/api/telemetry/ingest`
   - Buat & salin **Personal Bridge Token**.
4. Buka game **Umamusume** → buka menu **Mejichan** → tempel **Bridge URL** & **Bridge Token** → klik **Save & Connect**.
5. Status langsung **`CONNECTED`** tanpa perlu Local Race Bridge!

---

## Langkah 7 — Cara Update di Masa Depan
Setiap kali ada update baru yang Anda push ke branch `production`:
1. Buka service Compose di Dokploy → klik **Deploy** (atau aktifkan **Auto Deploy** webhook GitHub).
2. Data PostgreSQL (`postgres_data`), Redis (`redis_data`), dan upload (`app_uploads`) tersimpan di Docker Volume sehingga **tidak pernah hilang saat redeploy**.

---

## Troubleshooting Cepat
- **`404 page not found` + `Not secure`:**
  Pastikan toggle **HTTPS** pada Domain Dokploy sudah **ON**, **Service Name** mengarah ke `app`, **Container Port** = `3000`, dan tidak ada service lain yang memakai domain sama.
- **`502 Bad Gateway`:**
  Buka tab **Logs** di Dokploy pada service `migrate` dan `app`. Biasanya terjadi jika salah satu env wajib (`POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `SESSION_SECRET`, `BOOTSTRAP_ADMIN_PASSWORD`) belum diisi atau masih menunggu `app` selesai booting (~20 detik).
- **Sertifikat SSL Let's Encrypt gagal terbit:**
  Pastikan DNS A Record mengarah ke IP VPS yang benar, port `80` & `443` VPS terbuka di firewall, dan Cloudflare proxy (jika pakai) dimatikan sementara saat penerbitan pertama.
