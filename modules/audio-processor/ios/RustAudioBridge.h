#pragma once
#include <stdint.h>

/// Resample + normalize + denoise input audio file to 16kHz mono WAV for Whisper.
/// Returns 0 on success, negative error code on failure.
int32_t process_audio_for_whisper(const char* input_path, const char* output_path, uint32_t sample_rate_out);

/// Returns duration in milliseconds, or -1 on error.
int64_t get_audio_duration_ms(const char* path);
