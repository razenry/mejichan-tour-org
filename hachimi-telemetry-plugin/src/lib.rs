mod api;
mod telemetry;

use std::{
    collections::HashSet,
    ffi::c_void,
    sync::{
        atomic::{AtomicBool, AtomicU64, Ordering},
        mpsc::{self, SyncSender},
        Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use once_cell::sync::OnceCell;
use api::{
    FieldInfo, HachimiApi, HachimiGetApiFn, Il2CppArray, Il2CppClass, Il2CppObject,
    Il2CppString, InitResult,
};
use telemetry::{
    RunnerFrame, RunnerIdentity, TelemetryPayload, TelemetrySource, TELEMETRY_SCHEMA_VERSION,
};

const EXPECTED_API_VERSION: i32 = 3;
const DEFAULT_BRIDGE_URL: &str = "http://127.0.0.1:47821/telemetry";
const POLL_INTERVAL: Duration = Duration::from_millis(200);
const HEARTBEAT_INTERVAL: Duration = Duration::from_secs(2);

static API: OnceCell<HachimiApi> = OnceCell::new();
static SENDER: OnceCell<SyncSender<TelemetryPayload>> = OnceCell::new();
static SESSION_ID: OnceCell<String> = OnceCell::new();
static SEQ: AtomicU64 = AtomicU64::new(0);
static RACE_ACTIVE: AtomicBool = AtomicBool::new(false);
static SYMBOLS: OnceCell<RaceSymbols> = OnceCell::new();

struct RuntimeTracker {
    race_counter: u64,
    current_race_key: Option<String>,
    race_announced: bool,
    finished_gates: HashSet<i32>,
    last_poll: Instant,
    last_heartbeat: Instant,
}

static TRACKER: OnceCell<Mutex<RuntimeTracker>> = OnceCell::new();

struct RaceSymbols {
    race_manager_class: *mut Il2CppClass,
    horse_manager_field: *mut FieldInfo,
    get_race_info: usize,
    get_horse_race_infos: usize,

    // HorseRaceInfo fields & methods
    distance_field: *mut FieldInfo,
    last_speed_field: *mut FieldInfo,
    hp_field: *mut FieldInfo,
    max_hp_field: *mut FieldInfo,
    phase_field: *mut FieldInfo,
    get_chara_name: usize,
    get_horse_data: usize,
    get_cur_order: usize,
    is_finished: usize,

    // HorseData methods
    get_gate_no: usize,
    hd_get_chara_name: usize,
    get_trainer_name: usize,

    // RaceInfo methods
    get_course_distance: usize,

    unavailable_fields: Vec<String>,
}

unsafe impl Send for RaceSymbols {}
unsafe impl Sync for RaceSymbols {}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn source() -> TelemetrySource {
    TelemetrySource {
        kind: "hachimi-plugin",
        version: env!("CARGO_PKG_VERSION"),
        simulated: false,
    }
}

fn next_seq() -> u64 {
    SEQ.fetch_add(1, Ordering::Relaxed)
}

fn session_id() -> String {
    SESSION_ID
        .get_or_init(|| format!("hachimi-{}", now_ms()))
        .clone()
}

fn send_payload(payload: TelemetryPayload) {
    if let Some(tx) = SENDER.get() {
        // Non-blocking try_send so we never stall the game's render/main thread.
        let _ = tx.try_send(payload);
    }
}

fn start_sender_worker() {
    let (tx, rx) = mpsc::sync_channel::<TelemetryPayload>(128);
    if SENDER.set(tx).is_err() {
        return;
    }

    let url = std::env::var("HACHIMI_BRIDGE_URL")
        .unwrap_or_else(|_| DEFAULT_BRIDGE_URL.to_string());
    let plugin_token = std::env::var("LOCAL_PLUGIN_TOKEN").ok();

    std::thread::spawn(move || {
        let agent = ureq::AgentBuilder::new()
            .timeout(Duration::from_millis(800))
            .build();

        while let Ok(msg) = rx.recv() {
            let mut req = agent.post(&url).set("Content-Type", "application/json");
            if let Some(ref tok) = plugin_token {
                req = req.set("x-plugin-token", tok);
            }
            let _ = req.send_json(&msg);
        }
    });
}

fn map_phase(raw: i32) -> Option<&'static str> {
    match raw {
        0 => Some("start"),
        1 => Some("middle"),
        2 => Some("end"),
        3 => Some("last"),
        _ => None,
    }
}

unsafe fn resolve_symbols(api: &HachimiApi) -> Option<RaceSymbols> {
    let image = (api.il2cpp_get_assembly_image)(c"umamusume.dll".as_ptr());
    if image.is_null() {
        api.error("umamusume.dll image not found");
        return None;
    }

    let race_manager_class = (api.il2cpp_get_class)(image, c"Gallop".as_ptr(), c"RaceManager".as_ptr());
    let horse_manager_class = (api.il2cpp_get_class)(image, c"Gallop".as_ptr(), c"RaceHorseManagerBase".as_ptr());
    let horse_race_info_class = (api.il2cpp_get_class)(image, c"Gallop".as_ptr(), c"HorseRaceInfo".as_ptr());
    let horse_data_class = (api.il2cpp_get_class)(image, c"Gallop".as_ptr(), c"HorseData".as_ptr());
    let race_info_class = (api.il2cpp_get_class)(image, c"Gallop".as_ptr(), c"RaceInfo".as_ptr());

    let mut unavailable = Vec::new();

    unsafe fn track_field(
        api: &HachimiApi,
        unavailable: &mut Vec<String>,
        class: *mut api::Il2CppClass,
        name: &std::ffi::CStr,
        label: &str,
    ) -> *mut FieldInfo {
        if class.is_null() {
            unavailable.push(label.to_string());
            return std::ptr::null_mut();
        }
        let f = (api.il2cpp_get_field_from_name)(class, name.as_ptr());
        if f.is_null() {
            unavailable.push(label.to_string());
        }
        f
    }

    unsafe fn track_method(
        api: &HachimiApi,
        unavailable: &mut Vec<String>,
        class: *mut api::Il2CppClass,
        name: &std::ffi::CStr,
        args: i32,
        label: &str,
    ) -> usize {
        if class.is_null() {
            unavailable.push(label.to_string());
            return 0;
        }
        let addr = (api.il2cpp_get_method_addr)(class, name.as_ptr(), args) as usize;
        if addr == 0 {
            unavailable.push(label.to_string());
        }
        addr
    }

    let syms = RaceSymbols {
        race_manager_class,
        horse_manager_field: track_field(api, &mut unavailable, race_manager_class, c"_horseManager", "RaceManager._horseManager"),
        get_race_info: track_method(api, &mut unavailable, race_manager_class, c"get_RaceInfo", 0, "RaceManager.get_RaceInfo"),
        get_horse_race_infos: track_method(api, &mut unavailable, horse_manager_class, c"GetHorseRaceInfos", 0, "RaceHorseManagerBase.GetHorseRaceInfos"),

        distance_field: track_field(api, &mut unavailable, horse_race_info_class, c"_distance", "HorseRaceInfo._distance"),
        last_speed_field: track_field(api, &mut unavailable, horse_race_info_class, c"_lastSpeed", "HorseRaceInfo._lastSpeed"),
        hp_field: track_field(api, &mut unavailable, horse_race_info_class, c"_hp", "HorseRaceInfo._hp"),
        max_hp_field: track_field(api, &mut unavailable, horse_race_info_class, c"_maxHp", "HorseRaceInfo._maxHp"),
        phase_field: track_field(api, &mut unavailable, horse_race_info_class, c"_phase", "HorseRaceInfo._phase"),
        get_chara_name: track_method(api, &mut unavailable, horse_race_info_class, c"get_CharaName", 0, "HorseRaceInfo.get_CharaName"),
        get_horse_data: track_method(api, &mut unavailable, horse_race_info_class, c"get_HorseData", 0, "HorseRaceInfo.get_HorseData"),
        get_cur_order: track_method(api, &mut unavailable, horse_race_info_class, c"get_CurOrder", 0, "HorseRaceInfo.get_CurOrder"),
        is_finished: track_method(api, &mut unavailable, horse_race_info_class, c"IsFinished", 0, "HorseRaceInfo.IsFinished"),

        get_gate_no: track_method(api, &mut unavailable, horse_data_class, c"get_GateNo", 0, "HorseData.get_GateNo"),
        hd_get_chara_name: track_method(api, &mut unavailable, horse_data_class, c"get_charaName", 0, "HorseData.get_charaName"),
        get_trainer_name: track_method(api, &mut unavailable, horse_data_class, c"get_TrainerName", 0, "HorseData.get_TrainerName"),

        get_course_distance: track_method(api, &mut unavailable, race_info_class, c"get_CourseDistance", 0, "RaceInfo.get_CourseDistance"),
        unavailable_fields: unavailable,
    };

    // Hook RaceHorseManagerBase.Init(1) and Release(0) for lifecycle boundaries.
    if !horse_manager_class.is_null() {
        let init_addr = (api.il2cpp_get_method_addr)(horse_manager_class, c"Init".as_ptr(), 1);
        let release_addr = (api.il2cpp_get_method_addr)(horse_manager_class, c"Release".as_ptr(), 0);
        let hachimi = (api.hachimi_instance)();
        let interceptor = (api.hachimi_get_interceptor)(hachimi);
        if !init_addr.is_null() {
            (api.interceptor_hook)(interceptor, init_addr, hook_race_init as *mut c_void);
        }
        if !release_addr.is_null() {
            (api.interceptor_hook)(interceptor, release_addr, hook_race_release as *mut c_void);
        }
    }

    Some(syms)
}

type RaceInitFn = extern "C" fn(*mut Il2CppObject, *mut Il2CppObject);
extern "C" fn hook_race_init(this: *mut Il2CppObject, race_info: *mut Il2CppObject) {
    if let Some(api) = API.get() {
        let hachimi = unsafe { (api.hachimi_instance)() };
        let interceptor = unsafe { (api.hachimi_get_interceptor)(hachimi) };
        let orig_ptr = unsafe { (api.interceptor_get_trampoline_addr)(interceptor, hook_race_init as *mut c_void) };
        if !orig_ptr.is_null() {
            let orig: RaceInitFn = unsafe { std::mem::transmute(orig_ptr) };
            orig(this, race_info);
        }
    }

    if let Some(tracker_lock) = TRACKER.get() {
        if let Ok(mut tr) = tracker_lock.lock() {
            tr.race_counter += 1;
            tr.current_race_key = Some(format!("{}-r{}", session_id(), tr.race_counter));
            tr.race_announced = false;
            tr.finished_gates.clear();
        }
    }
    RACE_ACTIVE.store(true, Ordering::Release);
}

type RaceReleaseFn = extern "C" fn(*mut Il2CppObject);
extern "C" fn hook_race_release(this: *mut Il2CppObject) {
    RACE_ACTIVE.store(false, Ordering::Release);

    if let Some(tracker_lock) = TRACKER.get() {
        if let Ok(mut tr) = tracker_lock.lock() {
            if let Some(race_key) = tr.current_race_key.take() {
                if tr.race_announced {
                    send_payload(TelemetryPayload::RaceEnded {
                        schema_version: TELEMETRY_SCHEMA_VERSION,
                        source: source(),
                        session_id: session_id(),
                        seq: next_seq(),
                        sent_at_ms: now_ms(),
                        race_key,
                    });
                }
            }
            tr.race_announced = false;
            tr.finished_gates.clear();
        }
    }

    if let Some(api) = API.get() {
        let hachimi = unsafe { (api.hachimi_instance)() };
        let interceptor = unsafe { (api.hachimi_get_interceptor)(hachimi) };
        let orig_ptr = unsafe { (api.interceptor_get_trampoline_addr)(interceptor, hook_race_release as *mut c_void) };
        if !orig_ptr.is_null() {
            let orig: RaceReleaseFn = unsafe { std::mem::transmute(orig_ptr) };
            orig(this);
        }
    }
}

unsafe extern "C" fn on_present(_swapchain: *mut c_void, _userdata: *mut c_void) {
    let Some(api) = API.get() else { return };
    let Some(syms) = SYMBOLS.get() else { return };
    let Some(tracker_lock) = TRACKER.get() else { return };

    let (need_hb, need_poll) = {
        let Ok(mut tr) = tracker_lock.lock() else { return };
        let now = Instant::now();
        let hb = now.duration_since(tr.last_heartbeat) >= HEARTBEAT_INTERVAL;
        if hb {
            tr.last_heartbeat = now;
        }
        let poll = RACE_ACTIVE.load(Ordering::Acquire) && now.duration_since(tr.last_poll) >= POLL_INTERVAL;
        if poll {
            tr.last_poll = now;
        }
        (hb, poll)
    };

    if need_hb {
        send_payload(TelemetryPayload::Heartbeat {
            schema_version: TELEMETRY_SCHEMA_VERSION,
            source: source(),
            session_id: session_id(),
            seq: next_seq(),
            sent_at_ms: now_ms(),
            unavailable_fields: syms.unavailable_fields.clone(),
        });
    }

    if need_poll {
        let main_thread = (api.il2cpp_get_main_thread)();
        if !main_thread.is_null() {
            (api.il2cpp_schedule_on_thread)(main_thread, poll_race_on_main_thread);
        }
    }
}

unsafe extern "C" fn poll_race_on_main_thread() {
    if !RACE_ACTIVE.load(Ordering::Acquire) {
        return;
    }
    let Some(api) = API.get() else { return };
    let Some(syms) = SYMBOLS.get() else { return };
    let Some(tracker_lock) = TRACKER.get() else { return };

    if syms.race_manager_class.is_null()
        || syms.horse_manager_field.is_null()
        || syms.get_horse_race_infos == 0
    {
        return;
    }

    let race_manager = (api.il2cpp_get_singleton_like_instance)(syms.race_manager_class);
    if race_manager.is_null() {
        return;
    }

    let mut horse_manager: *mut Il2CppObject = std::ptr::null_mut();
    (api.il2cpp_get_field_value)(
        race_manager,
        syms.horse_manager_field,
        &mut horse_manager as *mut _ as *mut c_void,
    );
    if horse_manager.is_null() {
        return;
    }

    let get_infos: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppArray =
        std::mem::transmute(syms.get_horse_race_infos);
    let arr_ptr = get_infos(horse_manager);
    if arr_ptr.is_null() {
        return;
    }

    let count = (*arr_ptr).max_length.min(18);
    if count == 0 {
        return;
    }
    let items_ptr = arr_ptr.add(1) as *const *mut Il2CppObject;
    let slice = std::slice::from_raw_parts(items_ptr, count);

    let Ok(mut tr) = tracker_lock.lock() else { return };
    let Some(race_key) = tr.current_race_key.clone() else { return };

    if !tr.race_announced {
        let mut runners = Vec::with_capacity(count);
        for &info in slice {
            if info.is_null() {
                continue;
            }
            let horse_data = if syms.get_horse_data != 0 {
                let f: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppObject = std::mem::transmute(syms.get_horse_data);
                f(info)
            } else {
                std::ptr::null_mut()
            };
            let gate = if !horse_data.is_null() && syms.get_gate_no != 0 {
                let f: extern "C" fn(*mut Il2CppObject) -> i32 = std::mem::transmute(syms.get_gate_no);
                f(horse_data)
            } else {
                continue;
            };
            if !(1..=18).contains(&gate) {
                continue;
            }
            let chara_name = if syms.get_chara_name != 0 {
                let f: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppString = std::mem::transmute(syms.get_chara_name);
                api.read_il2cpp_string(f(info))
            } else {
                None
            }
            .or_else(|| {
                if !horse_data.is_null() && syms.hd_get_chara_name != 0 {
                    let f: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppString = std::mem::transmute(syms.hd_get_chara_name);
                    api.read_il2cpp_string(f(horse_data))
                } else {
                    None
                }
            })
            .unwrap_or_else(|| format!("Gate {gate}"));

            let trainer_name = if !horse_data.is_null() && syms.get_trainer_name != 0 {
                let f: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppString = std::mem::transmute(syms.get_trainer_name);
                api.read_il2cpp_string(f(horse_data))
            } else {
                None
            };

            runners.push(RunnerIdentity { gate, chara_name, trainer_name });
        }

        if !runners.is_empty() {
            let course_distance = if syms.get_race_info != 0 && syms.get_course_distance != 0 {
                let get_ri: extern "C" fn() -> *mut Il2CppObject = std::mem::transmute(syms.get_race_info);
                let ri = get_ri();
                if !ri.is_null() {
                    let get_cd: extern "C" fn(*mut Il2CppObject) -> i32 = std::mem::transmute(syms.get_course_distance);
                    let d = get_cd(ri);
                    if d > 0 { Some(d) } else { None }
                } else {
                    None
                }
            } else {
                None
            };

            tr.race_announced = true;
            send_payload(TelemetryPayload::RaceDetected {
                schema_version: TELEMETRY_SCHEMA_VERSION,
                source: source(),
                session_id: session_id(),
                seq: next_seq(),
                sent_at_ms: now_ms(),
                race_key: race_key.clone(),
                course_distance,
                runners,
            });
        }
        return;
    }

    // Emit live frame + newly observed finishes
    let mut frames = Vec::with_capacity(count);
    for &info in slice {
        if info.is_null() || syms.get_horse_data == 0 || syms.get_gate_no == 0 {
            continue;
        }
        let get_hd: extern "C" fn(*mut Il2CppObject) -> *mut Il2CppObject = std::mem::transmute(syms.get_horse_data);
        let hd = get_hd(info);
        if hd.is_null() {
            continue;
        }
        let get_gate: extern "C" fn(*mut Il2CppObject) -> i32 = std::mem::transmute(syms.get_gate_no);
        let gate = get_gate(hd);
        if !(1..=18).contains(&gate) {
            continue;
        }

        let read_f32 = |field: *mut FieldInfo| -> Option<f32> {
            if field.is_null() {
                return None;
            }
            let mut v: f32 = 0.0;
            (api.il2cpp_get_field_value)(info, field, &mut v as *mut _ as *mut c_void);
            if v.is_finite() { Some(v) } else { None }
        };

        let distance = read_f32(syms.distance_field).map(|d| d.max(0.0));
        let speed = read_f32(syms.last_speed_field).map(|s| s.max(0.0));
        let hp = read_f32(syms.hp_field);
        let max_hp = read_f32(syms.max_hp_field).filter(|&m| m > 0.0);
        let phase = if !syms.phase_field.is_null() {
            let mut raw: i32 = -1;
            (api.il2cpp_get_field_value)(info, syms.phase_field, &mut raw as *mut _ as *mut c_void);
            map_phase(raw)
        } else {
            None
        };
        let cur_order = if syms.get_cur_order != 0 {
            let f: extern "C" fn(*mut Il2CppObject) -> i32 = std::mem::transmute(syms.get_cur_order);
            let o = f(info);
            if (1..=18).contains(&o) { Some(o) } else { None }
        } else {
            None
        };
        let finished = if syms.is_finished != 0 {
            let f: extern "C" fn(*mut Il2CppObject) -> bool = std::mem::transmute(syms.is_finished);
            Some(f(info))
        } else {
            None
        };

        if finished == Some(true) && !tr.finished_gates.contains(&gate) {
            tr.finished_gates.insert(gate);
            send_payload(TelemetryPayload::RunnerFinished {
                schema_version: TELEMETRY_SCHEMA_VERSION,
                source: source(),
                session_id: session_id(),
                seq: next_seq(),
                sent_at_ms: now_ms(),
                race_key: race_key.clone(),
                gate,
                cur_order,
            });
        }

        frames.push(RunnerFrame {
            gate,
            distance,
            speed,
            hp,
            max_hp,
            phase,
            cur_order,
            finished,
        });
    }

    if !frames.is_empty() {
        send_payload(TelemetryPayload::Frame {
            schema_version: TELEMETRY_SCHEMA_VERSION,
            source: source(),
            session_id: session_id(),
            seq: next_seq(),
            sent_at_ms: now_ms(),
            race_key,
            runners: frames,
        });
    }
}

unsafe extern "C" fn on_game_initialized(_userdata: *mut c_void) {
    let Some(api) = API.get() else { return };
    if let Some(syms) = resolve_symbols(api) {
        let count_unavail = syms.unavailable_fields.len();
        let _ = SYMBOLS.set(syms);
        api.info(&format!("Telemetry plugin initialized (unavailable fields: {count_unavail})"));
    }
}

#[no_mangle]
pub extern "C" fn hachimi_init_v3(get_api: HachimiGetApiFn, version: i32) -> InitResult {
    if version < EXPECTED_API_VERSION {
        return InitResult::Error;
    }
    let Some(api) = (unsafe { HachimiApi::load(get_api) }) else {
        return InitResult::Error;
    };

    let _ = TRACKER.set(Mutex::new(RuntimeTracker {
        race_counter: 0,
        current_race_key: None,
        race_announced: false,
        finished_gates: HashSet::new(),
        last_poll: Instant::now(),
        last_heartbeat: Instant::now() - HEARTBEAT_INTERVAL,
    }));

    start_sender_worker();
    unsafe {
        (api.hachimi_register_on_game_initialized)(Some(on_game_initialized), std::ptr::null_mut());
        (api.hachimi_register_present_callback)(Some(on_present), std::ptr::null_mut());
    }
    api.info("hachimi_telemetry v3 registered");
    let _ = API.set(api);
    InitResult::Ok
}
