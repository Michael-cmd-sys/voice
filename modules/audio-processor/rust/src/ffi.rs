use std::ffi::CStr;
use std::os::raw::c_char;
use crate::processing;

/// Process audio file for Whisper: resample to target_sr mono WAV, normalize, denoise.
/// Returns 0 on success, negative error code on failure.
#[no_mangle]
pub extern "C" fn process_audio_for_whisper(
    input_path: *const c_char,
    output_path: *const c_char,
    sample_rate_out: u32,
) -> i32 {
    if input_path.is_null() || output_path.is_null() {
        return -1;
    }
    let input = unsafe { CStr::from_ptr(input_path) }.to_str().unwrap_or("");
    let output = unsafe { CStr::from_ptr(output_path) }.to_str().unwrap_or("");
    match processing::process(input, output, sample_rate_out) {
        Ok(_) => 0,
        Err(e) => e,
    }
}

/// Returns duration in milliseconds, or -1 on error.
#[no_mangle]
pub extern "C" fn get_audio_duration_ms(path: *const c_char) -> i64 {
    if path.is_null() {
        return -1;
    }
    let p = unsafe { CStr::from_ptr(path) }.to_str().unwrap_or("");
    processing::duration_ms(p).unwrap_or(-1)
}
