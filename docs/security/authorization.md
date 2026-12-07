# Authorization & Role-Based Access Control (RBAC)

## 1. Peran Pengguna
- **`SUPER_ADMIN`**:
  - Mengelola seluruh akun pengguna (`/admin/users`, `/api/admin/users`).
  - Mengatur kebijakan registrasi (`OPEN`, `INVITE_ONLY`, `ADMIN_ONLY`), verifikasi email, dan kode undangan (`/api/admin/settings`).
  - Melihat statistik sistem dan `SecurityAuditLog` (`/api/admin/audit-logs`).
  - Dapat mengelola katalog skill global (`/api/skills/seed`, `/api/skills/import`).
- **`USER` (Client / Organizer)**:
  - Mengelola turnamen, grup, pertandingan, tim, peserta, spotlight, overlay, hasil manual, dan konfigurasi pribadi miliknya sendiri.
  - Tidak dapat mengakses `/admin/users`, `/api/admin/*`, atau resource milik user lain (`HTTP 403 Forbidden`).

## 2. Validasi Server-Side & Proteksi CSRF
- Seluruh API privat memvalidasi identitas pengguna dari cookie sesi DB-backed di server (`requireUser`, `requireSuperAdmin`, `assertTournamentAccess`, `assertMatchAccess`, `assertGroupAccess`, `assertTeamAccess`, `assertPlayerAccess`, `assertSpotlightAccess`).
- Aplikasi **tidak pernah mempercayai `userId` dari request client**.
- Permintaan mutasi berbasis cookie (`POST`/`PUT`/`PATCH`/`DELETE`) diverifikasi origin-nya oleh [`lib/security/csrf.ts`](../../lib/security/csrf.ts).
- Middleware [`middleware.ts`](../../middleware.ts) melindungi seluruh rute `/admin/*` dan menyematkan header keamanan HTTP (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`, dan `Strict-Transport-Security`).
