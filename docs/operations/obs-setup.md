# OBS Studio Setup

All overlays are 1920×1080 Browser Sources built on a single unified dark broadcast design system (`#09080D` canvas, `#12101A` cards, `#FACC15` gold accents) with real-time SSE sync.

| Overlay | URL | Use Case |
|---|---|---|
| **Master Auto-Switch (Recommended)** | `/overlay/<tournamentId>` | Switches automatically when operator clicks a scene (`Idle`, `Lobby`, `Pre-Race Big 3`, `Live Race`, `Official Result`, `Post-Race Top 3`, `Standings`, `Next Match`) |
| Idle | `/overlay/<tournamentId>/idle` | Tournament standby, announcement, upcoming match & standings preview |
| Lobby | `/overlay/<tournamentId>/lobby` | Confirmed Mejichan room roster (dynamic 1–18 layout) or manual match teams |
| Big Three Spotlight | `/overlay/<tournamentId>/big-three` | Supports `?mode=pre` (Pre-Race Featured Picks) and `?mode=post` (Official Post-Race Top 3) |
| Live Race | `/overlay/<tournamentId>/live` | Transparent broadcast HUD + live telemetry rank strip over gameplay |
| Result | `/overlay/<tournamentId>/result` | Official match rankings & points |
| Standings | `/overlay/<tournamentId>/standings` | Cumulative tournament team & player leaderboard |
| Next Match | `/overlay/<tournamentId>/next-match` | Intermission / upcoming match info |

Never include private operator passwords or `BRIDGE_INGEST_TOKEN` in OBS URLs.
