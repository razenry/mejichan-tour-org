# Local Race Bridge

Runs on the operator's Windows PC alongside the game + Hachimi Edge.

## Security Model
- Listens strictly on `127.0.0.1:47821` (never `0.0.0.0` unless explicitly overridden).
- Validates every incoming message against `TelemetryMessageSchema` (`64 KiB` max).
- Deduplicates `(sessionId, seq)` and buffers up to 256 messages in memory during network drops.
- Forwards to the Next.js backend `/api/telemetry/ingest` over HTTPS/HTTP with `BRIDGE_INGEST_TOKEN`.

## Usage

```powershell
$env:TOURNAMENT_ID="<tournament-id>"
$env:TARGET_APP_URL="http://127.0.0.1:3000"
$env:BRIDGE_INGEST_TOKEN="<same-token-as-nextjs-server>"
npx tsx local-bridge/src/bridge.ts
```

### Simulated Race (Development Only)

```powershell
npx tsx local-bridge/src/simulator.ts
```
