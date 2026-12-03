# Mejichan (Custom Hachimi-Edge) Telemetry & Room Match Report

**Overall status: STATIC METADATA VERIFIED (IL2CPP v31), LIVE RUNTIME PENDING LIVE ROOM MATCH OBSERVATION.**
All class-to-field and class-to-method ownership below for `Gallop.HorseData`, `Gallop.WorkDataManager`, `Gallop.WorkRoomMatchData`, `Gallop.RoomMatchRoomInfo`, `Gallop.RoomMatchUserDetail`, and `Gallop.RoomMatchTrainedChara` was parsed directly from the installed Steam Global game's `global-metadata.dat` (IL2CPP metadata v31). Runtime field population in an active Room Match / Spectator session must still be confirmed live; until confirmed, operator confirmation remains mandatory for room association and official match results.

## 0. Evidence & Scope

| Item | Value |
|---|---|
| Custom build ("Mejichan") | `C:\Users\SIMA\2026\rea\Hachimi-Edge` branch `feature/mejichan` (forked from `df5bda10a78e7a08a91ad0bb561993d3e1a4011f`, GPL-3.0) |
| Game binary inspected | `C:\Program Files (x86)\Steam\steamapps\common\UmamusumePrettyDerby` (Region: `Global`) |
| Metadata binary | `UmamusumePrettyDerby_Data\il2cpp_data\Metadata\global-metadata.dat` (33,577,280 B, magic `0xFAB11BAF`, version `31`, SHA-256 `D9ABC96B9F063BDB5F67AD13C9B4C28FA40A166FD2411CA649327F4E4069DCFD`) |
| IL2CPP v31 table strides | `FieldDef = 12`, `PropertyDef = 20`, `MethodDef = 36`, `TypeDef = 88` |
| REA MCP | `rea-agents` 6.7.0 connected; no native disassembler provider (`ghidra`/`ida`/`kuna`) configured on this host |
| Integrity boundary | **Strictly read-only.** Mejichan only reads IL2CPP state and streams schema-v1 JSON to `127.0.0.1:47821/telemetry`. No gameplay manipulation, no network interception, no packet injection. |

---

## 1. Verified Class → Member Ownership (IL2CPP v31 Metadata)

### A. Room Match & Spectator (`Audience`) Detection

Accessed via `Gallop.WorkDataManager` (already hooked as `SingletonLike` in `WorkDataManager.rs`):

| Class | Member | Purpose | Verification |
|---|---|---|---|
| `Gallop.WorkDataManager` | `get_UserData()` | Returns `Gallop.WorkUserData` | Metadata v31 (High); Runtime Pending |
| `Gallop.WorkDataManager` | `get_RoomMatchData()` | Returns `Gallop.WorkRoomMatchData` | Metadata v31 (High); Runtime Pending |
| `Gallop.WorkUserData` | `get_ViewerId()`, `get_UserName()` | Local operator account identity for spectator match | Metadata v31 (High); Runtime Pending |
| `Gallop.WorkRoomMatchData` | `get_CurrentRoomData()` | Returns active `Gallop.RoomMatchRoomInfo` | Metadata v31 (High); Runtime Pending |
| `Gallop.WorkRoomMatchData` | `get_CurrentRoomUserList()` | Returns list/array of `Gallop.RoomMatchUserDetail` | Metadata v31 (High); Runtime Pending |
| `Gallop.WorkRoomMatchData` | `get_JoinWatchRoomNum()` | Count of watched/spectated rooms | Metadata v31 (High); Runtime Pending |
| `Gallop.RoomMatchRoomInfo` | `room_id`, `room_name`, `host_viewer_id`, `race_instance_id`, `season`, `weather`, `ground_condition`, `entry_num`, `current_entry_num`, `is_allow_watching`, `status`, `start_time` | Room metadata & capacity | Metadata v31 (High); Runtime Pending |
| `Gallop.RoomMatchUserDetail` | `viewer_id`, `name`, `leader_chara_id`, `leader_chara_dress_id`, `trained_chara_array`, `join_type`, `register_time` | Room participants & spectator role | Metadata v31 (High); Runtime Pending |
| `Gallop.RoomMatchTrainedChara` | `trained_chara_id`, `card_id`, `name`, `running_style`, `speed`, `stamina`, `power`, `guts`, `wiz`, `rank_score`, `rarity`, `join_type`, `member_id` | Entered Uma Musume roster per trainer | Metadata v31 (High); Runtime Pending |
| `.UserJoinType` | Enum members `Normal`, `Audience` | Distinguishes racers vs spectators | Metadata v31 (Medium — exact int ordinal logged live via `join_type` so runtime test confirms it) |

### B. Live Race Telemetry, Numeric IDs & Authoritative `FinishOrder`

| Class | Member | Purpose | Verification |
|---|---|---|---|
| `Gallop.RaceManager` | `_horseManager`, `get_RaceInfo()` | Active race singleton | Source + Metadata v31 (High) |
| `Gallop.RaceHorseManagerBase` | `Init(1)`, `Release(0)`, `GetHorseRaceInfos()` | Race active lifecycle + runner list | Source + Metadata v31 (High) |
| `Gallop.HorseRaceInfo` | `_distance`, `_lastSpeed`, `_hp`, `_maxHp`, `_phase`, `_skillManager`, `get_CurOrder()`, `IsFinished()`, `get_HorseData()`, `get_CharaName()` | Per-runner live frame | Source + Metadata v31 (High) |
| `Gallop.HorseData` | `get_GateNo()`, `get_charaName()`, `get_TrainerName()` | Runner display identity | Source + Metadata v31 (High) |
| `Gallop.HorseData` | `get_ViewerId()`, `get_CardId()`, `get_TrainedCharaId()`, `charaId` | **Numeric participant & Uma IDs** (directly on `HorseData`, not only string names!) | Metadata v31 (High); Runtime Pending |
| `Gallop.HorseData` | `FinishOrder`, `FinishTimeRaw`, `FinishTimeScaled`, `FinishDiffTimeFromPrev` | **Final placement directly on `HorseData`** (eliminating sole reliance on `HorseRaceInfoReplay`) | Metadata v31 (High); Runtime Pending |
| `Gallop.SkillManager` | `GetUsedSkillIdList()` | Activated skills (polled & diffed) | Source + Metadata v31 (High) |
| `Gallop.RaceInfo` | `get_CourseDistance()` (Global) | Race course distance | Source + Metadata v31 (High) |

---

## 2. Mejichan Architecture & Clean Operator UI

To satisfy the single-operator requirement cleanly without carrying Hachimi's consumer mod menus:

- **Built directly into `Hachimi-Edge` (`feature/mejichan`)**: `src/core/mejichan_telemetry.rs` runs on the Unity main thread inside `GameSystem_Update`, wrapped in `microseh::try_seh` (Windows SEH crash protection) and type-checks IL2CPP fields via `il2cpp_field_get_type` before reading.
- **Unnecessary Hachimi UI removed (`src/core/gui.rs`)**: Disabled FirstTimeSetup wizard, auto-updater checks/progress bar, translation menus, Discord RPC, SMTC, Free Camera HUD, live/race replay sliders, RaceStatHud, shortcuts editor, and danger zone.
- **Mejichan In-Game Panel**: Shows only Bridge status (`CONNECTED`/`WAITING`), enable toggle, Bridge URL, `Rescan Now`, live Room & Spectator status (including raw `join_type`), detected room roster, live race order/finish summary, minimal display controls (FPS slider, Always on Top, Toggle Game UI), and collapsible Diagnostics (`unavailable_fields`, `last_error`).
- **Decoupled wire contract**: Mejichan streams schema-v1 JSON (`heartbeat`, `room_detected`, `room_updated`, `room_left`, `race_detected`, `frame`, `skill_used`, `runner_finished`, `race_ended`) to the Local Race Bridge (`127.0.0.1:47821/telemetry`). `tour-org` has zero dependency on Hachimi internals or IL2CPP class names.

---

## 3. Items Requiring Live Room Match Observation

| Item | Current Status | How Live Test Confirms It |
|---|---|---|
| Exact `UserJoinType` enum ordinal (`Normal` vs `Audience`) | Pending runtime read | Mejichan sidebar & `room_detected` JSON report raw `join_type` + `trainedCharas.length` |
| Whether `WorkRoomMatchData.get_CurrentRoomUserList()` populates when operator enters as pure spectator (`Audience`) | Pending runtime read | Enter a Room Match as spectator and observe `Room & Spectator` panel + bridge logs |
| Whether `Gallop.HorseData.FinishOrder` populates during live Room Match finish | Pending runtime read | Complete one Room Match race and check `F#1..F#N` in Mejichan sidebar & `race_ended.finishOrder` |
| Countdown signal before gate open | Unavailable in static metadata | Remains explicit operator action (`COUNTDOWN`) |
| Official match result authority | Operator-confirmed | Telemetry proposes provisional ranking; operator always confirms official result |
