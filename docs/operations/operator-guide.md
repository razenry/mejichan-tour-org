# Operator Guide (Single-Operator Workflow)

1. **Select Tournament & Match:** Open `/admin/race-control`, choose the active tournament and match.
2. **Authenticate:** If prompted, sign in with `OPERATOR_PASSWORD` and your operator name (used in the correction audit log).
3. **Prepare Lobby:** Click **LOBBY** in the OBS Broadcast Scene bar.
4. **Start Local Race Bridge (when using telemetry):** Run `local-bridge/src/bridge.ts` with `TOURNAMENT_ID` and `BRIDGE_INGEST_TOKEN`.
5. **Confirm Mapping:** When `MAPPING_REQUIRED` appears, verify each gate's participant and click **Confirm Mapping**.
6. **Monitor Live Race:** Switch OBS to **LIVE** and monitor live standings, phase, and timeline events.
7. **Review Top 3 & Confirm:** When `COMPLETED`, review the `PROVISIONAL` Top 3 and any warnings, reorder if necessary, and click **Confirm Official Result**.
8. **Publish Result / Standings / Next Match:** Switch OBS to **RESULT** or **SPOTLIGHT**, then click **Next Match →** to advance.
9. **Manual Correction (if needed):** Click **Correct Official Placement**, adjust the order, provide a mandatory reason, and save. All versions are preserved in `PlacementCorrection`.
