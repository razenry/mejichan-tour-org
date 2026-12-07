# OFFICIAL MANUAL BOOK — UMA MUSUME LEAGUE

**Panduan Resmi Operasional untuk Super Admin, Tournament Organizer, Operator, dan Client**
Versi Dokumen: `2.0.0` | Bahasa: Indonesia

---

## Chapter 1 — Introduction

### 1.1 Tentang Uma Musume League
**Uma Musume League** adalah platform manajemen turnamen, kontrol siaran OBS realtime, pelacakan posisi live berbasis telemetry **Hachimi-Edge / REA**, serta dokumentasi hasil pertandingan (PDF) yang dirancang untuk siaran komunitas maupun kompetisi resmi Umamusume: Pretty Derby.

### 1.2 Fungsi & Fitur Utama
- **Multi-User Workspace Terisolasi:** Satu server dapat digunakan banyak penyelenggara secara bersamaan dengan turnamen, peserta, overlay, bridge token, dan konfigurasi yang terpisah.
- **Broadcast Control & Live Race Overlay:** Dua layout live terpisah (**Roster Layout** dan **Real-Time Position Board** 1–18 peserta dengan 1/2 kolom responsif) lengkap dengan indikator akselerasi, skill aktif, debuff, pemulihan, stamina, overtake, dan turun posisi.
- **Integrasi Hachimi-Edge / REA:** Pembacaan posisi 1-based akurat (`CurOrder + 1`), status skill, akselerasi fisika, dan deteksi room Mejichan.
- **Manual Result Recording & PDF Export:** Pencatatan hasil akhir pertandingan oleh panitia secara manual dengan referensi telemetry read-only, arsip historis, dan ekspor PDF A4 profesional.
- **Windows Integration Installer (`.exe`):** Aplikasi desktop mandiri untuk memasang, memperbaiki, dan menghapus DLL integrasi secara aman bagi client Windows.

### 1.3 Arsitektur Penggunaan
```text
[Umamusume Steam + Hachimi-Edge DLL]
        │ (HTTP localhost:47821)
        ▼
[Local Race Bridge (Personal Bridge Token)]
        │ (HTTPS /api/telemetry/ingest)
        ▼
[Uma Musume League VPS (Next.js + PostgreSQL + Redis + Caddy HTTPS)]
        ├── Dashboard Organizer (/admin/*) — dilindungi Login + RBAC
        └── OBS Browser Source (/overlay/<id>/*?key=<overlayAccessKey>) — Realtime SSE
```

---

## Chapter 2 — Account & Login

### 2.1 Registrasi Akun
1. Buka halaman `/register`.
2. Masukkan **Username** (3–32 karakter), **Email** valid, dan **Password** kuat (minimal 10 karakter, mengandung huruf besar, huruf kecil, dan angka).
3. Apabila Super Admin mengaktifkan mode **Invite-Only**, masukkan **Kode Undangan** (`UML-...`) yang diberikan admin.
4. Setelah pendaftaran berhasil, sistem otomatis membuat **Workspace** dan konfigurasi default khusus akun Anda.

### 2.2 Login & Logout
- Buka `/login`, masukkan username atau email beserta password Anda.
- Untuk keluar dari perangkat saat ini, klik tombol ikon **Keluar (Logout)** pada bagian bawah sidebar kiri.
- Untuk keluar dari seluruh browser/perangkat sekaligus, buka **Workspace Settings (`/admin/settings`) → Keluar Semua Perangkat**.

### 2.3 Reset Password & Ubah Password
- **Lupa Password:** Klik **Lupa password?** di halaman `/login` → masukkan email → gunakan token yang diterima pada halaman `/reset-password`. Seluruh sesi lama otomatis dicabut setelah reset.
- **Ubah Password:** Buka `/admin/settings` → bagian **Ubah Password** → masukkan password lama dan password baru.

### 2.4 Keamanan Akun
- Password dienkripsi dengan **Argon2id** (tidak pernah disimpan plaintext).
- Proteksi brute-force membatasi 5 kali gagal login dalam 15 menit per IP/akun (`HTTP 429`).
- Pantau daftar sesi aktif di `/admin/settings` dan cabut sesi perangkat yang tidak dikenal.

---

## Chapter 3 — Dashboard

### 3.1 Navigasi Sidebar
- **Broadcast Control (`/admin/race-control`):** Kendali utama scene OBS, deteksi room Mejichan, Pre-Race Big Three, Live Position Debug Inspector, dan pencatatan hasil manual.
- **OBS Overlays (`/admin/overlay`):** Preview interaktif seluruh scene/widget OBS, penyalinan URL dengan kunci akses `?key=...`, pengaturan tema, kepadatan, dan animasi.
- **Tournament Setup (`/admin/tournaments`):** Pembuatan dan pengelolaan turnamen, grup, pertandingan, tim, pemain, dan penugasan Uma.
- **Workspace Settings (`/admin/settings`):** Konfigurasi pribadi terisolasi, Personal Bridge Token, unduhan Windows Installer, ubah password, dan sesi aktif.
- **Super Admin (`/admin/users`):** *(Khusus Super Admin)* Manajemen seluruh akun pengguna, mode registrasi, kode undangan, statistik penggunaan, dan Security Audit Log.

---

## Chapter 4 — Configuration

Setiap akun memiliki konfigurasi independen yang tersimpan di database (`/admin/settings`):
- **Overlay Theme & Layout:** Pilihan tema (*Broadcast Dark*, *Fresh Green*, *Forest*, *Ocean*, *Sunset*, *Dark*), resolusi kanvas (`1080p`, `720p`, `vertical`), dan mode *Reduced Motion* untuk OBS ringan.
- **OBS Settings:** Target FPS dan resolusi standar.
- **Tournament Settings:** Default jarak, lintasan, dan batas peserta (maksimal 18).
- **Hachimi / Local Bridge:** Port bridge lokal (default `47821`) dan batas timeout stale telemetry (default `5000 ms`).
- **Result & PDF Preferences:** Label tanda tangan panitia default pada dokumen PDF.
- **Export / Import / Reset Default:** Gunakan tombol **Export JSON** untuk mencadangkan konfigurasi Anda, **Import JSON** untuk memindahkan ke akun/server lain, atau **Reset Default** untuk mengembalikan ke pengaturan awal.

---

## Chapter 5 — Tournament Management

1. Buka **Tournament Setup (`/admin/tournaments`)**.
2. Klik **Create Tournament** dan isi nama turnamen, hari/stage, serta batas maksimal peserta per match (hingga 18).
3. Setiap turnamen baru otomatis mendapatkan **`overlayAccessKey`** unik agar URL overlay OBS aman.
4. Tambahkan **Team** dan **Player** (logo tim mendukung PNG/JPG/WebP/GIF; SVG ditolak demi keamanan XSS).
5. Buat **Group** dan **Match** (tentukan Track, Race Type, Distance, Weather, Track Condition), lalu atur peserta dan Uma masing-masing.

---

## Chapter 6 — Hachimi/REA Integration

### 6.1 Pemasangan DLL dengan Installer
1. Unduh `UmaMusumeIntegrationInstaller.exe` dari menu **Workspace Settings** (`/admin/settings`).
2. Tutup game Umamusume, jalankan installer, pastikan direktori game valid, lalu klik **Install**.
3. Installer otomatis memverifikasi SHA-256 dan membuat backup sebelum memasang `winhttp.dll`.

### 6.2 Koneksi Local Race Bridge
1. Buat **Personal Bridge Token** di `/admin/settings` dan salin token tersebut (hanya tampil sekali).
2. Jalankan Local Race Bridge pada PC yang sama dengan game:
```powershell
$env:TOURNAMENT_ID="<ID_TURNAMEN_ANDA>"
$env:TARGET_APP_URL="https://<DOMAIN_ANDA>"
$env:BRIDGE_INGEST_TOKEN="<PERSONAL_BRIDGE_TOKEN_ANDA>"
npx tsx local-bridge/src/bridge.ts
```
3. Validasi koneksi di `http://127.0.0.1:47821/health` dan panel **Live Position Debug Inspector** di `/admin/race-control`.

---

## Chapter 7 — Live Race

### 7.1 Dual Layout (Roster + Position Board)
- **Roster Layout (`/overlay/<id>/roster` atau bagian kiri `/live`):** Menampilkan nomor identitas 2 digit (`01`–`18`), nama player, nama Uma, gambar karakter/kostum, peringkat live, status, dan tim secara stabil.
- **Real-Time Position Board (`/overlay/<id>/positions` atau bagian kanan `/live`):**
  - Otomatis **1 kolom** untuk 1–9 peserta dan **2 kolom seimbang** untuk 10–18 peserta tanpa scroll.
  - Perpindahan ranking menggunakan animasi GPU 2D yang halus dan bebas flicker.

### 7.2 Memahami Indikator Status Uma
Urutan prioritas tampilan pada leaderboard:
1. ✨ **Skill Aktif** — Uma sedang mengaktifkan skill.
2. ⚡ / `!` **Akselerasi** — Uma sedang berakselerasi (*Start Dash*, *Last Spurt*, skill akselerasi, atau akselerasi fisika).
3. ⚠️ **Debuff** — Uma terkena efek negatif (*Rushed*, *Late Start*, atau skill debuff).
4. 🔻 **Stamina** — Rasio HP/stamina Uma berada di level kritis.
5. 💚 **Pemulihan** — Uma menerima pemulihan stamina (skill recovery / kenaikan HP).
6. ↓ **Melambat** — Uma terhalang (*Blocked*) atau mengalami perlambatan tajam.
7. ↑ **Mendahului** — Uma naik peringkat (tampil sementara 2,8 detik).
8. ↓ **Turun Posisi** — Uma turun peringkat (tampil sementara 2,8 detik).
9. `—` **Normal** — Tidak ada kondisi khusus aktif.

> Jika telemetry terputus atau terlambat, indikator `STALE` atau `DISC` akan tampil jujur dan animasi dibekukan agar tidak memunculkan perpindahan posisi palsu.

---

## Chapter 8 — Result Recording & PDF Export

1. Setelah balapan selesai, buka panel **Manual Race Result Recording & Archive** di `/admin/race-control`.
2. Klik **Load from Telemetry / Roster** untuk mengisi urutan awal berdasarkan data Hachimi sebagai referensi (kolom *Telemetry Ref* bersifat read-only).
3. Panitia dapat mengoreksi **Posisi Akhir** (`1`–`18`), mengisi catatan per runner, dan menambahkan catatan panitia umum.
4. Klik **Simpan Arsip Hasil** (tidak otomatis mengubah klasemen turnamen).
5. Klik **Download PDF** untuk mengunduh laporan hasil resmi format A4 siap cetak/distribusi.

---

## Chapter 9 — OBS Integration

1. Buka **OBS Overlays (`/admin/overlay`)**.
2. Pilih sumber yang diinginkan:
   - **Master Auto-Switch:** 1 Browser Source untuk seluruh scene (`1920×1080`).
   - **Live Race HUD (`/live`):** Gabungan Roster + Position Board dengan area tengah transparan.
   - **Widget Terpisah:** `/roster` dan `/positions` bila ingin mengatur posisi bebas di OBS.
3. Klik tombol **Copy URL** (otomatis menyertakan `?key=<overlayAccessKey>`).
4. Di OBS Studio: tambahkan **Browser Source**, tempel URL, atur `Width: 1920`, `Height: 1080` (atau `1280×720`), dan biarkan Custom CSS kosong agar latar transparan tetap terjaga.

---

## Chapter 10 — Troubleshooting

| Masalah | Solusi |
|---|---|
| **Login gagal / terkunci (429)** | Tunggu hingga batas rate-limit selesai (maks 15 menit) atau minta Super Admin mereset akun Anda. |
| **Telemetry tidak terhubung** | Pastikan Local Bridge berjalan, `TOURNAMENT_ID` milik akun Anda sendiri, dan `BRIDGE_INGEST_TOKEN` adalah Personal Bridge Token aktif. |
| **Overlay OBS kosong / error 401** | Pastikan URL di OBS memuat parameter `?key=...` yang disalin langsung dari dashboard. |
| **Posisi tidak ter-update** | Cek status `STALE`/`DISC` pada Position Board dan buka Debug Inspector di `/admin/race-control`. |
| **Installer gagal memasang DLL** | Tutup game Umamusume terlebih dahulu; cek log di `%LOCALAPPDATA%\UmaMusumeIntegrationInstaller\install.log`. |
| **DLL tidak kompatibel / hash gagal** | Jangan gunakan file DLL dari pihak ketiga; unduh paket resmi yang cocok dengan manifest `/api/installer/manifest`. |

---

## Chapter 11 — FAQ

1. **Apakah User A bisa melihat turnamen atau overlay User B?**
   Tidak. Seluruh query database, endpoint API, SSE realtime, dan token bridge terisolasi berdasarkan kepemilikan akun.
2. **Apakah installer melakukan DLL injection atau memodifikasi file game inti?**
   Tidak. Installer hanya menyalin proxy DLL resmi yang terverifikasi SHA-256 dengan persetujuan pengguna, membuat backup otomatis, dan mendukung Uninstall + pemulihan penuh.
3. **Apakah mengubah konfigurasi di `/admin/settings` memengaruhi organizer lain?**
   Tidak. Setiap user memiliki baris `UserConfig` sendiri di database.
4. **Bagaimana jika saya ingin membatasi pendaftaran hanya untuk panitia tertentu?**
   Masuk sebagai Super Admin → `/admin/users` → ubah **Mode Registrasi** menjadi `INVITE_ONLY` atau `ADMIN_ONLY`.
