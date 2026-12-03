# Hachimi Edge Integration

## Supported Extension Point
Based on `docs/reverse-engineering/hachimi-telemetry-report.md`, the maintainable integration path is a **read-only C-ABI plugin** loaded via Hachimi Edge's Plugin API v3 (`hachimi_init_v3`, `config.windows.load_libraries`).

## Current Status
- **Blocked on runtime verification & build prerequisites:**
  - REA native provider (Ghidra 12.1.x + Java) is not configured on this machine.
  - MSVC Build Tools (`VCTools` + Windows SDK) is not installed yet on this machine.
  - Hachimi Edge has not been run against a test game copy yet, and `FinishOrder` / numeric runner IDs remain **UNRESOLVED** for live races.
- Until those blockers are resolved, the Next.js Race Engine and Local Race Bridge are verified using the explicitly labelled simulator (`local-bridge/src/simulator.ts`, `source.simulated = true`).

## Licensing & Integrity Rules
- Upstream Hachimi Edge is licensed under **GPL-3.0**. Review license obligations before redistributing any modified binary.
- The plugin must be strictly read-only: no gameplay automation, no outcome manipulation, no modifying race state.
