# OBS Studio Setup

All overlays are 1920×1080 Browser Sources with transparent backgrounds where appropriate and automatic real-time sync (no manual refresh needed).

| Overlay | URL | Use Case |
|---|---|---|
| Auto-Switch (Recommended) | `/overlay/<tournamentId>` | Automatically switches between Lobby, Live, Result, Profile, and Spotlight |
| Lobby | `/overlay/<tournamentId>/lobby` | Pre-race team & Uma lineups |
| Live Race | `/overlay/<tournamentId>/live` | Transparent center over gameplay |
| Result | `/overlay/<tournamentId>/result` | Match rankings & points |
| Spotlight | `/overlay/<tournamentId>/spotlight` | Character/player showcase |
| Standings | `/overlay/<tournamentId>/standings` | Cumulative tournament team & player leaderboard |
| Next Match | `/overlay/<tournamentId>/next-match` | Intermission / upcoming match info |

Never include private operator passwords or `BRIDGE_INGEST_TOKEN` in OBS URLs.
