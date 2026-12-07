# Changelog

## [2.0.0] — 2026-12-07
### Added — Production Readiness, Multi-Tenant Security, Docker & Windows Installer
- **Multi-User & Data Isolation:** Added `User`, `UserSession`, `UserConfig`, `UserBridgeToken`, `VerificationToken`, `InviteCode`, `SystemSetting`, and `SecurityAuditLog` models, plus `ownerId` and `overlayAccessKey` ownership fields on `Tournament` and `Player`.
- **Authentication & RBAC:** Implemented Argon2id password hashing (`@node-rs/argon2`), DB-backed HttpOnly sessions, brute-force rate limiting (Redis + memory fallback), CSRF origin protection, email verification, forgot/reset/change password, session revocation, logout-all-devices, and Super Admin console (`/admin/users`).
- **Workspace Isolation & Personal Bridge Tokens:** Added `/admin/settings` for independent per-user configuration (export/import/reset) and revocable Personal Bridge Tokens bound to tournament ownership.
- **OBS Overlay Key Protection:** Protected `/api/overlay/[tournamentId]` and `/api/realtime` SSE with per-tournament `?key=<overlayAccessKey>` or owner session, blocking cross-tenant wildcard eavesdropping.
- **Upload Security:** Blocked SVG data-URL uploads across client (`TeamLogoUpload`) and server (`validateSafeImageUrl`).
- **Production Deployment Stack:** Added multi-stage non-root `Dockerfile`, `docker-compose.prod.yml` (Next.js + Postgres 17 + Redis 7 + Caddy auto-HTTPS), `.dockerignore`, `.env.example`, and backup/restore scripts with SHA-256 verification.
- **Windows Executable Installer:** Built standalone Go native Win32 GUI `UmaMusumeIntegrationInstaller.exe` with Steam auto-detection, VC++ x64 check, SHA-256 verification, automatic backup/rollback, Repair, Uninstall, and dashboard manifest integration (`/api/installer/manifest`).
- **Official Documentation:** Added complete Server & Client Installation Guides, Security & Architecture docs, `PRODUCTION_CHECKLIST.md`, and 11-chapter Indonesian Official Manual Book.

## [1.1.0] — 2026-12-06
- Refined Live Race Overlay with GPU-accelerated 2D smooth animations, prioritized Indonesian status indicators + legend, and responsive 1–9 (1 col) / 10–18 (2 cols) leaderboard.
- Fixed 0-indexed `CurOrder`/`FinishOrder` synchronization in `Hachimi-Edge`, added Manual Race Result Recording Archive and A4 PDF Export.
