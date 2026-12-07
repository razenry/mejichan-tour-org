# Multi-Tenant Architecture

## Model Kepemilikan
- **Root Tenant Boundary:** `User` (`id`, `role: SUPER_ADMIN | USER`, `status: ACTIVE | SUSPENDED | PENDING_VERIFICATION`).
- **Owned Resources:** `Tournament.ownerId`, `Player.ownerId`, `UserConfig.userId`, `UserBridgeToken.userId`, `UserSession.userId`.
- **Inherited Ownership:** `Group`, `Match`, `Team`, `MatchParticipant`, `OverlaySettings`, `SpotlightConfiguration`, `RaceSession`, `RoomSession`, `OfficialMatchResult`, `RaceResultArchive` semuanya diisolasi melalui `Tournament.ownerId`.

## Alur Validasi Setiap Request
1. **Cookie / Bearer Session → `getAuthenticatedUser(req)`:** Hash SHA-256 token dicocokkan ke `UserSession` (memeriksa `revokedAt == null`, `expiresAt > now`, dan `user.status == "ACTIVE"`).
2. **CSRF Guard:** Permintaan mutasi dari browser diverifikasi `Origin`/`Referer` terhadap `Host`/`APP_URL`.
3. **Ownership Assertion:** Helper `assertTournamentAccess`, `assertMatchAccess`, `assertGroupAccess`, `assertTeamAccess`, `assertPlayerAccess`, dan `assertSpotlightAccess` membandingkan `resource.ownerId === user.id` (kecuali `SUPER_ADMIN`). Pelanggaran dicatat ke `SecurityAuditLog`.
4. **OBS Overlay Access:** `assertOverlayOrUserAccess` memvalidasi `?key=<tournament.overlayAccessKey>` secara timing-safe atau session pemilik turnamen.
5. **Defense-in-Depth RLS (Opsional):** [`prisma/sql/enable-rls.sql`](../../prisma/sql/enable-rls.sql).
