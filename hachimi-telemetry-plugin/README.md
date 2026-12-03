# Hachimi Telemetry Plugin (Read-Only, Plugin API v3)

A separate `cdylib` plugin for **Hachimi Edge** (`hachimi_init_v3`).
Strictly read-only: reads live IL2CPP race state on the game's main thread and forwards JSON telemetry (`schemaVersion = 1`) over localhost to `local-bridge` (`http://127.0.0.1:47821/telemetry`).

## Build

```powershell
cd hachimi-telemetry-plugin
cargo test
cargo build --release
```

Output: `target/release/hachimi_telemetry.dll`

## Hachimi Edge Configuration (`config.json`)

Add `hachimi_telemetry.dll` to `windows.load_libraries`:

```json
{
  "windows": {
    "load_libraries": ["hachimi_telemetry.dll"]
  }
}
```

## Notes
- Any field that fails to resolve at runtime is reported in `heartbeat.unavailableFields` rather than fabricated.
- Licensed under `GPL-3.0-only` to align with Hachimi Edge.
