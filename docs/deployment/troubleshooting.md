# Deployment Troubleshooting

| Gejala | Penyebab Umum | Solusi |
|---|---|---|
| Container `uml-app` berstatus `unhealthy` | `DATABASE_URL` salah atau `postgres` belum siap | Jalankan `docker compose -f docker-compose.prod.yml logs app` dan pastikan variabel `POSTGRES_PASSWORD` cocok |
| Login selalu kembali ke `/login` di HTTPS | `COOKIE_SECURE=true` aktif saat diakses lewat HTTP biasa | Akses lewat `https://` melalui Caddy, atau set `COOKIE_SECURE=false` khusus uji lokal HTTP |
| OBS Overlay menampilkan `401` / kosong | URL disalin tanpa parameter `?key=...` | Gunakan tombol **Copy Master OBS URL** / **Copy URL** dari dashboard agar `?key=<overlayAccessKey>` ikut tersalin |
| Rate limit `429` saat login | 5× gagal login dalam 15 menit | Tunggu sesuai header `Retry-After` atau periksa kredensial |
| SSE Live Race tertunda di balik Nginx/proxy lain | Proxy buffering aktif | Gunakan `deploy/Caddyfile` (`flush_interval -1`) atau set `proxy_buffering off;` jika memakai Nginx |
| Local Bridge gagal mengirim telemetry (`403`) | Token bridge bukan milik pemilik turnamen | Buat **Personal Bridge Token** di `/admin/settings` akun pemilik turnamen dan tempel ke `BRIDGE_INGEST_TOKEN` bridge |
