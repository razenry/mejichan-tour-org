#![allow(non_snake_case, dead_code)]

use std::ffi::{c_char, c_void, CStr};

pub type HachimiGetApiFn = extern "C" fn(name: *const c_char) -> *mut c_void;

#[repr(i32)]
#[derive(Debug, Clone, Copy, Eq, PartialEq)]
pub enum InitResult {
    Error = 0,
    Ok = 1,
}

#[repr(C)]
pub struct Il2CppObject {
    pub klass: *mut c_void,
    pub monitor: *mut c_void,
}

#[repr(C)]
pub struct Il2CppArray {
    pub obj: Il2CppObject,
    pub bounds: *mut c_void,
    pub max_length: usize,
}

pub type Il2CppClass = c_void;
pub type Il2CppImage = c_void;
pub type Il2CppString = c_void;
pub type Il2CppThread = c_void;
pub type FieldInfo = c_void;
pub type Hachimi = c_void;
pub type Interceptor = c_void;

pub type GameInitializedCallback = unsafe extern "C" fn(userdata: *mut c_void);
pub type PresentCallback = unsafe extern "C" fn(swapchain: *mut c_void, userdata: *mut c_void);

pub struct HachimiApi {
    pub hachimi_instance: unsafe extern "C" fn() -> *const Hachimi,
    pub hachimi_get_interceptor: unsafe extern "C" fn(*const Hachimi) -> *const Interceptor,
    pub interceptor_hook: unsafe extern "C" fn(*const Interceptor, *mut c_void, *mut c_void) -> *mut c_void,
    pub interceptor_get_trampoline_addr: unsafe extern "C" fn(*const Interceptor, *mut c_void) -> *mut c_void,
    pub il2cpp_get_assembly_image: unsafe extern "C" fn(*const c_char) -> *const Il2CppImage,
    pub il2cpp_get_class: unsafe extern "C" fn(*const Il2CppImage, *const c_char, *const c_char) -> *mut Il2CppClass,
    pub il2cpp_get_method_addr: unsafe extern "C" fn(*mut Il2CppClass, *const c_char, i32) -> *mut c_void,
    pub il2cpp_get_field_from_name: unsafe extern "C" fn(*mut Il2CppClass, *const c_char) -> *mut FieldInfo,
    pub il2cpp_get_field_value: unsafe extern "C" fn(*mut Il2CppObject, *mut FieldInfo, *mut c_void),
    pub il2cpp_get_singleton_like_instance: unsafe extern "C" fn(*mut Il2CppClass) -> *mut Il2CppObject,
    pub il2cpp_string_chars: unsafe extern "C" fn(*mut Il2CppString) -> *mut u16,
    pub il2cpp_string_length: unsafe extern "C" fn(*mut Il2CppString) -> i32,
    pub il2cpp_get_main_thread: unsafe extern "C" fn() -> *mut Il2CppThread,
    pub il2cpp_schedule_on_thread: unsafe extern "C" fn(*mut Il2CppThread, unsafe extern "C" fn()),
    pub hachimi_register_on_game_initialized: unsafe extern "C" fn(Option<GameInitializedCallback>, *mut c_void) -> bool,
    pub hachimi_register_present_callback: unsafe extern "C" fn(Option<PresentCallback>, *mut c_void) -> bool,
    pub log: unsafe extern "C" fn(i32, *const c_char, *const c_char),
}

unsafe fn resolve_fn<T>(get_api: HachimiGetApiFn, name: &CStr) -> Option<T> {
    let ptr = get_api(name.as_ptr());
    if ptr.is_null() {
        return None;
    }
    Some(std::mem::transmute_copy(&ptr))
}

impl HachimiApi {
    pub unsafe fn load(get_api: HachimiGetApiFn) -> Option<Self> {
        Some(Self {
            hachimi_instance: resolve_fn(get_api, c"hachimi_instance")?,
            hachimi_get_interceptor: resolve_fn(get_api, c"hachimi_get_interceptor")?,
            interceptor_hook: resolve_fn(get_api, c"interceptor_hook")?,
            interceptor_get_trampoline_addr: resolve_fn(get_api, c"interceptor_get_trampoline_addr")?,
            il2cpp_get_assembly_image: resolve_fn(get_api, c"il2cpp_get_assembly_image")?,
            il2cpp_get_class: resolve_fn(get_api, c"il2cpp_get_class")?,
            il2cpp_get_method_addr: resolve_fn(get_api, c"il2cpp_get_method_addr")?,
            il2cpp_get_field_from_name: resolve_fn(get_api, c"il2cpp_get_field_from_name")?,
            il2cpp_get_field_value: resolve_fn(get_api, c"il2cpp_get_field_value")?,
            il2cpp_get_singleton_like_instance: resolve_fn(get_api, c"il2cpp_get_singleton_like_instance")?,
            il2cpp_string_chars: resolve_fn(get_api, c"il2cpp_string_chars")?,
            il2cpp_string_length: resolve_fn(get_api, c"il2cpp_string_length")?,
            il2cpp_get_main_thread: resolve_fn(get_api, c"il2cpp_get_main_thread")?,
            il2cpp_schedule_on_thread: resolve_fn(get_api, c"il2cpp_schedule_on_thread")?,
            hachimi_register_on_game_initialized: resolve_fn(get_api, c"hachimi_register_on_game_initialized")?,
            hachimi_register_present_callback: resolve_fn(get_api, c"hachimi_register_present_callback")?,
            log: resolve_fn(get_api, c"log")?,
        })
    }

    pub fn info(&self, msg: &str) {
        if let Ok(cmsg) = std::ffi::CString::new(msg) {
            unsafe { (self.log)(3, c"hachimi_telemetry".as_ptr(), cmsg.as_ptr()) };
        }
    }

    pub fn error(&self, msg: &str) {
        if let Ok(cmsg) = std::ffi::CString::new(msg) {
            unsafe { (self.log)(1, c"hachimi_telemetry".as_ptr(), cmsg.as_ptr()) };
        }
    }

    pub unsafe fn read_il2cpp_string(&self, s: *mut Il2CppString) -> Option<String> {
        if s.is_null() {
            return None;
        }
        let len = (self.il2cpp_string_length)(s);
        if len <= 0 {
            return None;
        }
        let ptr = (self.il2cpp_string_chars)(s);
        if ptr.is_null() {
            return None;
        }
        let slice = std::slice::from_raw_parts(ptr, len as usize);
        Some(String::from_utf16_lossy(slice))
    }
}
