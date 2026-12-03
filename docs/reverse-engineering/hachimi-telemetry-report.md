# Hachimi Telemetry Report (Phase 1 — static feasibility)

**Overall status: PARTIALLY VERIFIED. Integration path is viable on paper; finish order, stable participant
identity and live-race behavior are UNRESOLVED. Do not build the production integration on the unresolved items.**

## 0. Method and limits (read first)

| Item | Value |
|---|---|
| Target repo | `https://github.com/kairusds/Hachimi-Edge` cloned to `C:\Users\SIMA\2026\rea\Hachimi-Edge` |
| Commit | `df5bda10a78e7a08a91ad0bb561993d3e1a4011f` (`Fix crash after race results screen on Global (#281)`) |
| Edge version | `Cargo.toml` `version = "0.34.2"` |
| Upstream compared | `Hachimi-Hachimi/Hachimi` @ `5688b71a` (v0.14.0); Edge is far ahead (race modules do not exist upstream) |
| License | GPL-3.0 (`LICENSE`) |
| Game on this PC | `C:\Program Files (x86)\Steam\steamapps\common\UmamusumePrettyDerby` (`UmamusumePrettyDerby.exe`, `GameAssembly.dll` 100,741,120 B, modified 2026-11-30) |
| Hachimi installed in game | **No** (no proxy DLL, no Hachimi files in the game folder) |
| REA | `rea-agents` 6.7.0, 207 tools. **No native analysis provider usable** (see `docs/integration/rea-workflow.md`) |

**What "verified" means here.** Everything below marked *Source* is read from Hachimi Edge's own source code. That proves
what Edge *expects* to find in the game, not that the game currently contains it. Only the string-table cross-check in
section 6 touched the real game files, and it is weak evidence. **No runtime observation of a race was performed.**
No game process was started, attached to, or modified.

Confidence scale: **High** = read directly in source and consistent across call sites; **Medium** = read in source but
only for a different code path (e.g. replay) or single call site; **Low** = inferred; **Unresolved** = no evidence.

## 1. Where does Hachimi obtain race data?

*Source.* Edge does not parse network traffic. It hooks the game's IL2CPP classes in `umamusume.dll` namespace
`Gallop` and reads managed objects directly:

| Class (namespace `Gallop`) | Used for | File |
|---|---|---|
| `RaceManager` | singleton; `_horseManager` field; `get_RaceInfo()` | `src/il2cpp/hook/umamusume/RaceManager.rs:26-34` |
| `RaceHorseManagerBase` | `GetHorseRaceInfos()` (all runners), `GetPlayerHorseIndex()`; hooks `Init(1)` and `Release(0)` | `RaceHorseManagerBase.rs:30-42` |
| `HorseRaceInfo` | per-runner live state | `HorseRaceInfo.rs:151-196` |
| `HorseData` | `get_GateNo`, `get_charaName`, `get_TrainerName` | `HorseData.rs:15-22` |
| `RaceInfo` | course type/distance/phase boundaries | `RaceInfo.rs:17-38` |
| `SkillManager` / `SkillBase` | used/all skill ids per runner | `gui.rs:2472-2490` |
| `RaceSimulateData`, `RaceSimulateHorseFrameData`, `RaceSimulateEventData` | pre-simulated frame/event data (`Speed`, `Hp`, event list) | `RaceSimulateData.rs`, `RaceSimulateHorseFrameData.rs` |

Confidence: **High** that Edge reads these; **Unresolved** whether they hold the same values in a tournament race
(see section 7).

## 2. Race lifecycle

*Source.*
- Race start: `RaceHorseManagerBase.Init(raceInfo)` is hooked and sets `RACE_ACTIVE = true` (`RaceHorseManagerBase.rs:16-21`).
- Race end / teardown: `RaceHorseManagerBase.Release()` sets `RACE_ACTIVE = false` (`RaceHorseManagerBase.rs:23-28`).
- Result screen: `RaceResultScene` hooks `SetupCapture`, `SetupTeamCapture`, `AlterUpdate`, `Release`
  (`RaceResultScene.rs:26-67`). **These are installed only when `region == Japan`** (`RaceResultScene.rs:50-53`).
  On the Global region Edge has no result-scene signal.
- Finish test: `HorseRaceInfo.IsFinished()` OR `_distance >= course distance` (`HorseRaceInfo.rs:116-128`), but Edge only
  evaluates it for the **player's** horse (`player_horse_info`, `HorseRaceInfo.rs:64-84`).

Confidence: **High** for start/teardown; **Medium** for finish detection (per-runner method exists, Edge only calls it for one runner).
No countdown event was found in the files read. States `COUNTDOWN`/`FINISHING` from the brief are **unresolved**.

## 3. Confirmed telemetry fields (readable per runner)

| Field | Accessor in Edge | Type | Confidence |
|---|---|---|---|
| Position (world) | field `_position` | Vector3 | High |
| Distance travelled | field `_distance` | f32 | High |
| Lane distance | field `_laneDistance` | f32 | High |
| Speed | field `_lastSpeed` (also `_minSpeed`, `_lastSelfSpeed`) | f32 | High |
| Stamina (HP) | fields `_hp`, `_maxHp` | f32 | High |
| Phase | field `_phase` | `RaceDefine.HorsePhase` | High |
| Current rank | `get_CurOrder()` / `get_PrevOrder()` | i32 | High (live rank only, not final) |
| Finished flag | `IsFinished()` | bool | Medium |
| Gate | `HorseData.get_GateNo()` | i32 | High |
| Character name | `HorseRaceInfo.get_CharaName()` / `HorseData.get_charaName()` | string | High |
| Trainer (player) name | `HorseData.get_TrainerName()` | string | High |
| Used skill ids | `SkillManager.GetUsedSkillIdList()` | `List<i32>` | High |
| All skill ids | `SkillManager.GetSkills()` + `SkillBase.get_SkillMasterId()` | i32[] | High |
| Raw stats | `get_RawSpeed/Stamina/Pow/Guts/Wiz`, `get_Motivation` | i32 | High |
| Start flags | `get_IsGoodStart/IsBadStart/IsStartDash`, `get_DelayTime` | bool/f32 | High |
| Course distance | `RaceInfo.get_CourseDistance()` (Global) | i32 | High |

Acceleration: Edge computes `accel`/`hp_drain` from the simulate frame data (`gui.rs` `sim_rates`), it is **not a stored field**.
Treat as derived, Medium.

## 4. Participant identity

*Source.* Available: `GateNo`, character display name, trainer name string.
Edge never reads a numeric character id, card/outfit id or viewer id.

- Names appear in the game's string table as `_charaId`, `_cardId`, `_viewerId`, `get_CharaId`, `get_CardId`,
  `get_ViewerId` (section 6) but **not attributable to a class** and **not used by Edge**. They are *candidates only*.
- Identity today = (`gate`, `charaName`, `trainerName`). Names can be duplicated or changed and gate is per-race.
  This matches the brief's warning: mapping must be match-aware and operator-confirmable.

Confidence: **High** for the three fields existing in Edge; **Unresolved** for any stable numeric identity.

## 5. Finish order / final placement — **UNRESOLVED (critical)**

- Edge reads `FinishOrder`, `FinishTimeScaled`, `FinishTimeDiffFromPrevHorse` through class **`HorseRaceInfoReplay`**
  (`HorseRaceInfoReplay.rs:93-95`), i.e. a **replay-specific** class.
- Edge's HUD calls those getters unconditionally on every object returned by `GetHorseRaceInfos`
  (`gui.rs:2465-2467`), while gating other replay-only data with `is_replay_manager` (`gui.rs:2219`, `2310`).
  Whether live-race objects are `HorseRaceInfoReplay` instances is **not established**. Calling a replay-class getter on a
  non-replay object is not guaranteed to return valid data.
- The only live, per-runner ordering signals proven readable are `get_CurOrder()` and `IsFinished()`.
  `CurOrder` at the instant `IsFinished` first becomes true is a **plausible heuristic**, not a verified final result.
- The game string table contains `RaceSimulateHorseResultData`, `FinishOrder`, `FinishTimeScaled`. These suggest a
  server/simulator result structure that may hold the authoritative order. **Not read, class/field layout unknown.**

Consequence for the brief: "Top 3 from verified finish order" **cannot be claimed** yet. Placement priority until verified:
manual confirmation required; telemetry may only propose a provisional order.

## 6. Cross-check against the installed game (weak evidence)

`UmamusumePrettyDerby_Data\il2cpp_data\Metadata\global-metadata.dat`
(33,577,280 bytes, magic `0xFAB11BAF`, metadata version 31,
SHA-256 `D9ABC96B9F063BDB5F67AD13C9B4C28FA40A166FD2411CA649327F4E4069DCFD`).

Exact null-delimited strings found (1 occurrence each): `HorseRaceInfo`, `RaceHorseManagerBase`, `RaceManager`, `HorseData`,
`RaceSimulateData`, `RaceSimulateFrameData`, `RaceSimulateHorseFrameData`, `RaceSimulateHorseResultData`, `RaceResultScene`,
`get_CurOrder`, `get_PrevOrder`, `IsFinished`, `get_GateNo`, `get_charaName`, `get_TrainerName`, `_lastSpeed`, `_hp`, `_maxHp`,
`_phase`, `_distance`, `_skillManager`, `GetHorseRaceInfos`, `get_CourseDistance`, `get_RaceInfo`, `get_FrameDataList`,
`_simEvDataList`, `SkillManager`, `FinishOrder`, `FinishTime`, `FinishTimeScaled`, `get_FinishOrder`, `RaceResult`,
`_charaId`, `_cardId`, `_viewerId`, `get_CharaId`, `get_CardId`, `get_ViewerId`, `_horseIndex`, `get_HorseIndex`.
Not found: `HorseResult`, `OnSkillActivate`.

**Limit:** this only shows the identifier text exists somewhere in the metadata. It does **not** prove the identifier belongs to
the expected class, has the expected signature, or that Edge's offsets match this build. Short names such as `_hp`,
`_phase`, `_distance` are very likely shared with unrelated classes. Confidence: **Low** as validation, **Medium** as a sanity check
that the game build is the IL2CPP v31 layout Edge targets. Real validation needs class-level IL2CPP metadata/decompilation (blocked, see 9).

## 7. Event and skill findings

- No push-style "skill activated" callback exists in Edge for live races. Live skill use is observable by **polling**
  `SkillManager.GetUsedSkillIdList()` and diffing (Source, Medium).
- Timed skill events (`SimulateEventType.Skill`, `GetSkillEventParam`) come from `RaceSimulateData._simEvDataList` and Edge only
  reads them when `is_replay_manager(...)` is true (`RaceManagerReplayBase.rs`, `gui.rs:2219`). Availability in live races: **Unresolved**.
- Position-change events must be derived by diffing `CurOrder`.

## 8. Integration mechanisms

| Mechanism | Evidence | Verdict |
|---|---|---|
| Plugin API v3 | `PluginInit::V3` / `hachimi_init_v3(get_api, version)`; `VERSION = 3` (`plugin_api.rs`); Windows loader reads `config.windows.load_libraries` and resolves `hachimi_init_v3` then `hachimi_init` (`src/windows/main.rs:13-45`) | **Supported extension point.** Best candidate |
| Plugin API surface | `get_api(name)` exposes `il2cpp_get_class`, `il2cpp_get_method_addr`, `il2cpp_get_field_from_name`, `il2cpp_get_field_value`, `il2cpp_get_singleton_like_instance`, `il2cpp_schedule_on_thread`, `il2cpp_get_main_thread`, `interceptor_hook`, `hachimi_register_on_game_initialized`, `hachimi_register_present_callback`, `log` | Sufficient to read fields and run on the game main thread without patching Edge |
| Built-in IPC | `src/core/ipc.rs`: `tiny_http` on `127.0.0.1:50433` (or `0.0.0.0` if `ipc_listen_all`), only when `enable_ipc`. POST commands: `StoryGotoBlock`, `ReloadLocalizedData`, `SoftReset`. | **No race/telemetry endpoint. No authentication.** Not usable as-is; `ipc_listen_all` would expose an unauthenticated command surface |
| Modify Edge itself | n/a | Rejected: maintenance burden, GPL-3.0, breaks on every upstream update |
| Network capture | not investigated | Out of scope for now |

**Recommended (design choice, not evidence-derived):** a separate read-only plugin using the V3 API that reads the fields in
section 3 on the game main thread (`il2cpp_schedule_on_thread`), diffs state, and pushes versioned messages to a
bridge over loopback (WebSocket or named pipe; both are Windows-local, choose when the bridge is built). The plugin must be the
client so the game never listens on a socket.

Maintainability risk: field and method names are resolved by string at runtime, so game updates that rename members fail at
init (Edge logs `get_method_addr: ... = NULL`) rather than silently misbehave. The plugin must treat any NULL
resolution as "field unavailable" and report it in its heartbeat.

## 9. Blockers and unresolved items

| ID | Blocker | Needed to unblock |
|---|---|---|
| B1 | REA has **no usable native provider** (Ghidra, IDA, Kuna not configured; Hopper unsupported on Windows). Cannot decompile or inspect `GameAssembly.dll`. | Owner supplies an extracted Ghidra 12.1.x release and Java, then `GHIDRA_INSTALL_DIR` (REA does not install these) |
| B2 | Hachimi/Edge is **not installed** in the game; no plugin built; no runtime evidence. | Owner approval to install Edge into a test copy of the game; build toolchain (MSVC Build Tools still pending admin install) |
| B3 | Live-race applicability of `FinishOrder` / result data. | Runtime read of a real race (B2) and/or decompilation (B1) |
| B4 | Game mode / region: which in-game mode runs the tournament, and whether this client sees all 18 runners as `HorseRaceInfo` entries. Region of this install not confirmed (Edge decides by package name). | Run one real race with the plugin in a test environment |
| B5 | No numeric stable participant id. | B1/B3 |
| B6 | Terms of service: loading a DLL into the game via a proxy is a modification of the client. | Owner decision; use only on authorized installs. No modification was made |

## 10. Answers to the ten investigation questions

1. **Where does Hachimi obtain race data?** From managed IL2CPP objects (`RaceManager` → `_horseManager` → `GetHorseRaceInfos`). High (source).
2. **Which structures hold race state?** `HorseRaceInfo`, `HorseData`, `RaceInfo`, `SkillManager`, `RaceSimulate*`. High (source).
3. **Which values update during a race?** Position, distance, speed, HP, phase, `CurOrder`, used skills. High (source), unobserved at runtime.
4. **How are participants uniquely identified?** Gate + character name + trainer name only. No numeric id verified. Unresolved.
5. **How is finishing order represented?** Not established for live races. `FinishOrder` exists via a replay class. Unresolved.
6. **Can the final result be obtained reliably?** Not yet. Heuristic from `CurOrder`+`IsFinished` only.
7. **Is there a supported extension point?** Yes: plugin API v3. High.
8. **Can a separate plugin expose telemetry safely?** Yes in principle (read-only, C ABI). Unproven at runtime.
9. **Unavailable/uncertain?** Final order, numeric ids, countdown, live skill-event timing, region behavior.
10. **Most maintainable?** Separate V3 plugin; avoids forking Edge. Medium.

## 11. Recommended next step

Stop before building the production plugin. First: (a) obtain a native provider (B1) or run Edge on a **test copy** of the game (B2),
(b) read one real race and record whether `FinishOrder` is valid in a live race (B3/B4). Until then the tournament app must treat
telemetry as **advisory** and require operator confirmation for every official result.
