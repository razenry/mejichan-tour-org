# Multi-Tenant Data Isolation

## 1. Kepemilikan Data (Database Schema)
- Setiap `Tournament` dan `Player` memiliki kolom `ownerId` yang berelasi ke `User.id`.
- Seluruh entitas turunan (`Group`, `Match`, `Team`, `MatchParticipant`, `OverlaySettings`, `SpotlightConfiguration`, `RaceSession`, `RoomSession`, `RaceResultArchive`, dll.) terikat ke `Tournament` sehingga kepemilikannya diwariskan secara konsisten.
- Setiap pengguna memiliki baris `UserConfig` independen (Overlay Theme, Layout, OBS, Tournament, Hachimi, Race, Result, UI Preferences) dan `UserBridgeToken` pribadi.

## 2. Isolasi Realtime (SSE) & OBS Overlay
- Setiap `Tournament` memiliki `overlayAccessKey` acak 24-byte unik.
- Endpoint `/api/overlay/[tournamentId]` (GET) dan `/api/realtime?tournamentId=...` (SSE) hanya dapat diakses oleh:
  1. Pemilik turnamen / Super Admin yang login, **atau**
  2. OBS Browser Source yang menyertakan parameter `?key=<overlayAccessKey>` yang valid.
- Wildcard SSE (`tournamentId=*`) ditolak untuk pengguna biasa dan hanya diizinkan bagi `SUPER_ADMIN`.

## 3. Isolasi Telemetry Bridge
- `POST /api/telemetry/ingest` memverifikasi melalui `verifyTenantBridgeToken` bahwa Personal Bridge Token pengirim benar-benar milik `ownerId` turnamen target (mencegah User B mengirim data palsu ke balapan User A).

## 4. Opsional: PostgreSQL Row-Level Security (RLS)
Skrip [`prisma/sql/enable-rls.sql`](../../prisma/sql/enable-rls.sql) tersedia untuk mengaktifkan pertahanan berlapis (defense-in-depth) pada level PostgreSQL bila deployment menggunakan role database non-superuser.
