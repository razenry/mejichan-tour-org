# Single-Operator Guide (Uma Musume + Mejichan + OBS)

1. **Start Stack:** Run the Next.js Tournament App (`http://127.0.0.1:3000`) and the Local Race Bridge (`127.0.0.1:47821`).
2. **Open Race Control:** Visit `/admin/race-control`, select the tournament & match, and sign in as Operator.
3. **Start Broadcast in Idle:** OBS Master Source (`/overlay/<tournamentId>`) starts on **Idle** (branding, optional announcement, upcoming match, standings preview).
4. **Launch Game with Mejichan & Join Room as Spectator:** Open Steam Uma Musume (`winhttp.dll` = Mejichan). Press `Insert` to open the clean **Mejichan** sidebar and confirm `Status: CONNECTED`. Enter the tournament Room Match as Spectator.
5. **Hybrid Spectator Confirmation:** In `/admin/race-control`, review the **Mejichan Automatic Room & Spectator Detection** banner, pick the tournament match, and click **Confirm Room & Publish Lobby**. Unconfirmed rooms are never published to OBS automatically.
6. **Pre-Race Big Three (Optional):** Pick up to 3 featured Uma from the synced room roster and click **Confirm & Publish Big Three**. Pre-race picks are clearly separated from official results.
7. **Race Start & Live Monitoring:** When the race starts, the room roster snapshot locks automatically so lobby changes cannot corrupt the active race. Confirm gate-to-participant mapping if prompted (`MAPPING_REQUIRED`) and switch OBS to **Live Race**.
8. **Review & Confirm Official Result:** Once the race finishes (`COMPLETED`), review the provisional order (preferring `HorseData.FinishOrder` when available), adjust if needed, and click **Confirm Official Result** (applies the active versioned Point Rules and stores an immutable scoring snapshot).
9. **Manual Post-Race Broadcast Control:** OBS never auto-advances after Result. Choose manually: **Show Result Table**, **Show Top 3 Podium**, **Show Standings**, **Show Next Match**, or **Return to Idle**.
10. **Auditable Corrections & Editable Point Rules:** Corrections create a new version (`v2`, `v3`, ...) with mandatory reason in `PlacementCorrection`. Editing Tournament Point Rules applies only to future confirmations and never alters historical match points.
