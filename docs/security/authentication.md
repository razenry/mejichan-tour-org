# Authentication Architecture & Security

## 1. Password Hashing
- Menggunakan **Argon2id** (`@node-rs/argon2`, parameter baseline OWASP: `memoryCost: 19456` KiB, `timeCost: 2`, `parallelism: 1`) melalui [`lib/security/password.ts`](../../lib/security/password.ts).
- Menyediakan fallback `crypto.scrypt` (N=32768, r=8, p=1) bila binding native Argon2 tidak tersedia di lingkungan tertentu.
- Kebijakan kekuatan password: minimal 10 karakter, wajib huruf besar (`A-Z`), huruf kecil (`a-z`), dan angka (`0-9`). Password tidak pernah disimpan dalam plaintext.

## 2. Session Management
- Setiap login menerbitkan token acak 32-byte (`base64url`) yang disimpan di database (`UserSession`) hanya dalam bentuk hash **SHA-256**.
- Cookie sesi `tour_org_session` disetel dengan atribut:
  - `HttpOnly: true` (tidak dapat dibaca JavaScript / anti-XSS token theft)
  - `SameSite: lax`
  - `Secure: true` pada HTTPS / production
  - Masa berlaku 7 hari (`USER_SESSION_TTL_MS`)
- Mendukung pencabutan sesi per perangkat (`DELETE /api/auth/sessions`) dan **Logout dari Seluruh Perangkat** (`POST /api/auth/logout-all`).

## 3. Brute-Force & Rate Limiting
- [`lib/security/rateLimit.ts`](../../lib/security/rateLimit.ts) menerapkan sliding-window rate limit menggunakan **Redis** (saat `REDIS_URL` aktif) dengan fallback in-memory:
  - Login gagal per IP+akun: maks 5 percobaan / 15 menit (`HTTP 429` + header `Retry-After`).
  - Login per IP: maks 20 percobaan / 15 menit.
  - Registrasi: maks 10 / 15 menit per IP; Forgot Password: maks 5 / 15 menit per IP.

## 4. Verifikasi Email & Reset Password
- Token verifikasi email (`EMAIL_VERIFY`, 24 jam) dan reset password (`PASSWORD_RESET`, 1 jam) disimpan sebagai hash SHA-256 sekali pakai di tabel `VerificationToken`.
- Reset password otomatis mencabut seluruh `UserSession` aktif milik akun tersebut.
- Endpoint `POST /api/auth/forgot-password` selalu mengembalikan respons seragam agar mencegah *email enumeration*.
