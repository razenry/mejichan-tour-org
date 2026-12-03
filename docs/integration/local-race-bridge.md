# Local Race Bridge (`local-bridge/`)

The Local Race Bridge runs on the operator's Windows PC and acts as the sole transport between the local game plugin and the deployed Next.js backend.

## Responsibilities
- Binds strictly to `127.0.0.1:47821` (`POST /telemetry`, `GET /health`, `GET /status`).
- Enforces `MAX_MESSAGE_BYTES` (`64 KiB`) and validates every message with `parseTelemetry()`.
- Deduplicates `(sessionId, seq)` and buffers up to `256` messages in FIFO order during backend disconnects.
- Attaches `Authorization: Bearer <BRIDGE_INGEST_TOKEN>` when forwarding to `/api/telemetry/ingest`.

The game process never connects directly to PostgreSQL or the public VPS without passing through the bridge.
