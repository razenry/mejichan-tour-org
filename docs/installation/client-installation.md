# Client Installation Guide (Windows 10 / 11)

Panduan pemasangan untuk penyelenggara turnamen / operator Windows agar dapat menggunakan **Uma Musume League**, memasang integrasi DLL secara aman dengan installer, dan menampilkan overlay di OBS Studio.

---

## 1. Persyaratan Windows
- Windows 10 atau Windows 11 (64-bit).
- Game **Umamusume: Pretty Derby** (Steam) terpasang dan dapat dijalankan.
- OBS Studio 30+ (untuk siaran livestream).
- Akun aktif pada dashboard **Uma Musume League**.

## 2. Mengunduh Installer
1. Login ke dashboard aplikasi Anda (`https://<domain-anda>/login`).
2. Buka menu **Workspace Settings** (`/admin/settings`).
3. Pada kartu **Uma Musume Integration Installer**, klik tombol **Unduh UmaMusumeIntegrationInstaller.exe**.
4. Jalankan langsung file `UmaMusumeIntegrationInstaller.exe` — installer bersifat mandiri (*self-contained*), sudah menyertakan paket `winhttp.dll` resmi terkompresi dan terverifikasi SHA-256 tanpa perlu folder `payload/` terpisah.

## 3. Memverifikasi Integritas Installer
Buka PowerShell di folder tempat file diunduh dan cocokkan hash SHA-256 dengan nilai resmi di dashboard:
```powershell
Get-FileHash .\UmaMusumeIntegrationInstaller.exe -Algorithm SHA256
```

## 4. Menjalankan Installer
1. Pastikan game **Umamusume Pretty Derby** sedang **ditutup** (tidak sedang berjalan).
2. Klik dua kali `UmaMusumeIntegrationInstaller.exe`.
3. Jendela **Uma Musume Integration Installer** akan muncul menampilkan versi, status instalasi, dan status Microsoft Visual C++ Redistributable (x64).

## 5. Mendeteksi Direktori Game
- Installer otomatis mencari instalasi Steam melalui Registry Windows dan `libraryfolders.vdf`.
- Jika folder game Anda berada di lokasi khusus, klik tombol **Browse...** lalu pilih folder yang berisi `UmamusumePrettyDerby.exe`.

## 6. Memasang Komponen Integrasi
1. Pastikan kotak centang **Hachimi-Edge Telemetry Integration (winhttp.dll)** dan **Backup otomatis** aktif.
2. Klik tombol **Install** lalu pilih **Yes** pada dialog konfirmasi.
3. Installer akan:
   - Memverifikasi checksum SHA-256 `winhttp.dll` terhadap manifest resmi.
   - Menyimpan backup file lama (jika ada) di `%LOCALAPPDATA%\UmaMusumeIntegrationInstaller\backups\`.
   - Memasang file secara atomik dan memverifikasi ulang hash pasca-instalasi.
   - Melakukan **rollback otomatis** jika terjadi kegagalan.

## 7. Memeriksa Status Integrasi
- Pada bagian atas installer, status akan berubah menjadi **TERPASANG (SHA-256 Terverifikasi)**.
- Jika Visual C++ Redistributable x64 belum terpasang, unduh dari tautan resmi Microsoft yang ditampilkan di dashboard (`https://aka.ms/vs/17/release/vc_redist.x64.exe`).

## 8. Menghubungkan Game ke Dashboard (Langsung via URL + Token)
Client **tidak perlu** menginstal Node.js atau menjalankan Local Race Bridge. Cukup gunakan **Bridge URL** dan **Bridge Token** langsung di dalam game:

1. Login ke dashboard, lalu buka **Workspace Settings** (`/admin/settings`) → bagian **Koneksi Langsung Mejichan (URL + Token)**.
2. Salin **Bridge URL** (`https://<domain-anda>/api/telemetry/ingest` untuk mode otomatis turnamen aktif terbaru, atau pilih turnamen spesifik).
3. Buat **Personal Bridge Token** baru (mis. label `PC Operator Utama`) lalu salin token tersebut.
4. Buka game **Umamusume** → buka menu overlay **Mejichan** (`F1` / tombol menu).
5. Tempel **Bridge URL** dan **Bridge Token**, lalu klik **Save & Connect**.
6. Status akan berubah menjadi **`CONNECTED`** dan telemetry live langsung masuk ke halaman **Race Control** serta overlay OBS Anda.

> *Catatan:* Local Race Bridge (`127.0.0.1:47821`) tetap didukung secara opsional untuk kebutuhan LAN/buffering offline.

## 9. Menjalankan OBS Studio
1. Di dashboard, buka **OBS Overlays** (`/admin/overlay`).
2. Salin URL **Master Auto-Switch** (atau URL khusus `/live`, `/roster`, `/positions`). URL sudah menyertakan parameter `?key=...` secara otomatis.
3. Di OBS Studio: **Sources → + → Browser** → tempel URL → atur resolusi `1920 × 1080` (atau `1280 × 720` sesuai preset).

## 10. Memperbaiki Instalasi (Repair)
Jika file game sempat diperbarui atau rusak, tutup game lalu buka installer dan klik **Repair**.

## 11. Uninstall dengan Aman
Tutup game, buka installer, lalu klik **Uninstall**. Installer hanya menghapus DLL integrasi yang hash-nya cocok dan mengembalikan file backup sebelumnya (tidak pernah menghapus file game lain).

## 12. Troubleshooting Cepat
- **Instalasi gagal / Access Denied:** pastikan game Umamusume sudah ditutup sepenuhnya melalui Task Manager.
- **Checksum SHA-256 gagal:** jangan gunakan file DLL dari sumber tidak resmi; unduh ulang paket resmi dari dashboard.
- **Log instalasi:** seluruh catatan aktivitas tersimpan di `%LOCALAPPDATA%\UmaMusumeIntegrationInstaller\install.log`.
