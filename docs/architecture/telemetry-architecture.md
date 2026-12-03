# Telemetry Architecture (Next.js Revision)

This document aligns the telemetry and real-time subsystem with the Next.js App Router architecture (`docs/architecture/system-overview.md`) and the static findings in `docs/reverse-engineering/hachimi-telemetry-report.md`.

## 1. End-to-End Pipeline

```text
Uma Musume Game (Windows)
  -> Hachimi Edge (Plugin API v3: hachimi_init_v3)
     -> Read-only Telemetry Plugin (planned, blocked on runtime verification)
        -> Local Race Bridge (Windows localhost, 127.0.0.1, per-session auth)
           -> HTTPS / WSS -> Next.js Backend (/api/telemetry/ingest)
              -> Zod Wire Validation (lib/telemetry/schema.ts)
              -> Race Engine State Machine (lib/race-engine/state.ts)
              -> Provisional Placement (lib/race-engine/placement.ts)
              -> Durable Writes: PostgreSQL (events, mappings, official results)
              -> Transient State & Fan-out: In-Process Hub (or Redis Pub/Sub if scaled)
                 -> SSE / WebSocket -> Operator Race Control + OBS Overlays
```

## 2. Wire Contract (`lib/telemetry/schema.ts`)

- **Schema version:** `TELEMETRY_SCHEMA_VERSION = 1`.
- **Size & bounds:** `MAX_MESSAGE_BYTES = 64 KiB`, `MAX_RUNNERS = 18`.
- **Strict honesty:** Only `gate` (`1..18`) is required per runner. All other fields (`distance`, `speed`, `hp`, `maxHp`, `phase`, `curOrder`, `finished`, `charaId`) are optional so unavailable fields remain `undefined` rather than fabricated zeros.
- **Simulation flag:** `source.simulated` is required on every envelope and propagated into `RaceSessionState.simulated`.
- **Message types:** `heartbeat`, `race_detected`, `frame`, `skill_used`, `runner_finished`, `race_ended`.

## 3. Real-Time Transport Evaluation (Next.js + VPS)

- **Current implementation (`lib/events.ts`, `app/api/realtime/route.ts`):** Server-Sent Events (SSE) with 15s keep-alive heartbeats and `useOverlayRealtime` client hook (120ms debounce, raw-text diff, 30s/4s fallback polling). Fixed `globalThis.realtimeHub` caching so production route bundles share one hub per Node process.
- **High-frequency telemetry separation:**
  - Raw `frame` messages must **never** trigger full `/api/overlay/[tournamentId]` database hydration or broadcast to every OBS overlay on every tick.
  - High-frequency frames update transient in-memory/Redis race state and are throttled/aggregated before pushing to the Operator Race Control and Live Race overlay.
  - Meaningful domain events (`race_detected`, `runner_finished`, `race_completed`, `result_confirmed`) are persisted and fanned out to all relevant overlays.
- **Scaling note:** On a single Node.js VPS process, the shared `realtimeHub` + Next.js SSE/WebSocket server works without extra infrastructure. If multiple worker processes are introduced, back `realtimeHub` with Redis Pub/Sub.
