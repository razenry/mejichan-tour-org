# Pre-Production Security Audit Checklist

| No | Area | Kontrol Keamanan | Status Verifikasi |
|---|---|---|---|
| 1 | Authentication | Password di-hash Argon2id (`@node-rs/argon2`), tanpa plaintext | Terverifikasi (unit & integration test) |
| 2 | Session Security | Token sesi SHA-256 di DB, `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS), revoke & logout-all | Terverifikasi |
| 3 | Brute-Force Protection | Sliding-window rate limit (Redis + memory fallback) pada login, register, forgot-password | Terverifikasi (`429 Retry-After`) |
| 4 | Authorization / RBAC | Role `SUPER_ADMIN` vs `USER` divalidasi server-side di seluruh rute `/api/admin/*` | Terverifikasi (`403` untuk non-admin) |
| 5 | Anti-IDOR / Cross-Tenant | `assertTournamentAccess` & helper kepemilikan di seluruh 37+ API; `ownerId` dari sesi | Terverifikasi (User B ditolak `403` pada resource User A) |
| 6 | Realtime / SSE Isolation | Wildcard `*` diblokir non-admin; `?key=<overlayAccessKey>` atau owner session wajib | Terverifikasi |
| 7 | Telemetry Bridge Isolation | Personal Bridge Token terikat ke `ownerId` turnamen target | Terverifikasi |
| 8 | Upload & XSS Hardening | `validateSafeImageUrl` & `TeamLogoUpload` menolak `image/svg+xml` dan `javascript:` | Terverifikasi |
| 9 | Secret Exposure | Tidak ada `passwordHash`, `tokenHash`, atau secret env dikirim ke frontend/manifest | Terverifikasi |
| 10 | Installer Security | SHA-256 manifest verification, backup & rollback, tanpa DLL injection / secret | Terverifikasi (`go test`) |
