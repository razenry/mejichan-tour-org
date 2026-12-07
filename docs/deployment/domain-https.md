# Konfigurasi Domain, HTTPS, Security Headers & Realtime Proxy

## 1. Pengaturan DNS
Arahkan DNS record domain Anda ke IP publik VPS:
- **A Record:** `league.example.com` → `<IPv4_VPS>`
- **AAAA Record (opsional):** `league.example.com` → `<IPv6_VPS>`

## 2. Reverse Proxy & Auto-HTTPS (Caddy)
File `deploy/Caddyfile` secara otomatis:
- Memperoleh dan memperbarui sertifikat TLS Let's Encrypt untuk `{$APP_DOMAIN}`.
- Mengalihkan seluruh trafik HTTP (port 80) ke HTTPS (port 443).
- Menambahkan header keamanan (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`) dan menyembunyikan header `Server`.
- Menonaktifkan buffering (`flush_interval -1`) pada jalur `/api/realtime*` sehingga Server-Sent Events (SSE) untuk OBS Browser Source mengalir instan tanpa delay.

## 3. Akses OBS Browser Source Melalui HTTPS
Setiap turnamen memiliki `overlayAccessKey` unik yang disematkan otomatis pada URL salinan dashboard:
```text
https://league.example.com/overlay/<tournamentId>/live?key=<overlayAccessKey>
```
Dengan cara ini:
- OBS Browser Source dapat mengakses overlay tanpa perlu login manual di Chromium CEF.
- Pengguna lain tidak dapat mengakses overlay atau stream SSE turnamen milik pengguna lain tanpa `key` yang sah.
- Pemilik turnamen dapat memutar ulang (rotate) kunci overlay kapan saja melalui API `PUT /api/tournaments/[id]` (`{ "rotateOverlayKey": true }`).
