use crate::audio::{read_wav_mono, write_wav_mono, Audio};
use crate::dfn::denoise;
use crate::normalize::normalize_to_lufs;
use crate::resample::{to_48k, TARGET_SR};
use anyhow::{Context, Result};
use std::path::Path;
use std::time::Instant;

pub struct PipelineConfig {
    pub use_dfn: bool,
    pub normalize: bool,
    pub target_lufs: f64,
}

pub struct PipelineStats {
    /// processing_time / audio_duration — must be < 1.0 for on-device feasibility
    pub rtf: f64,
    pub input_secs: f64,
    pub gain_db: f64,
}

/// Run the enhancement chain: read → resample to 48k → DFN denoise → loudness normalize → write.
/// Output is written atomically (temp file + rename): a failed run never leaves a partial file.
pub fn enhance_file(input: &Path, output: &Path, cfg: &PipelineConfig) -> Result<PipelineStats> {
    let audio = read_wav_mono(input)?;
    let input_secs = audio.samples.len() as f64 / audio.sample_rate as f64;

    let started = Instant::now();
    let mut work = to_48k(&audio)?;
    if cfg.use_dfn {
        work.samples = denoise(&work.samples)?;
    }
    let mut gain_db = 0.0;
    if cfg.normalize {
        gain_db = normalize_to_lufs(&mut work.samples, TARGET_SR, cfg.target_lufs, -1.0)?;
    }
    let rtf = started.elapsed().as_secs_f64() / input_secs.max(1e-9);

    // Create a unique temporary file in the output directory for atomic write
    let output_dir = output.parent().unwrap_or_else(|| std::path::Path::new("."));
    let tmp = tempfile::NamedTempFile::new_in(output_dir)
        .with_context(|| format!("creating temp file in {}", output_dir.display()))?;
    let tmp_path = tmp.path();
    write_wav_mono(tmp_path, &Audio { samples: work.samples, sample_rate: TARGET_SR })?;
    // Persist the temp file by renaming it to the target (atomic on POSIX)
    tmp.persist(output)
        .with_context(|| format!("renaming temp file to {}", output.display()))?;

    Ok(PipelineStats { rtf, input_secs, gain_db })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::{read_wav_mono, write_wav_mono, Audio};
    use std::f32::consts::PI;

    fn fixture_wav(name: &str, sr: u32) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join("enhancelab_pipeline_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(name);
        // Speech-like harmonic tone with syllabic amplitude envelope + mild noise,
        // loud enough (-20 dBFS range) to survive DFN's speech-preservation filter.
        let mut seed = 0xDEADBEEFu32;
        let mut rng = move || {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            (seed as f32 / u32::MAX as f32) - 0.5
        };
        let samples: Vec<f32> = (0..(sr * 2) as usize)
            .map(|i| {
                let t = i as f32 / sr as f32;
                let env = (2.0 * PI * 3.0 * t).sin().max(0.0); // syllable-rate envelope
                let speech = env
                    * (0.3 * (2.0 * PI * 150.0 * t).sin()
                        + 0.2 * (2.0 * PI * 300.0 * t).sin()
                        + 0.1 * (2.0 * PI * 450.0 * t).sin());
                speech + 0.05 * rng()
            })
            .collect();
        write_wav_mono(&path, &Audio { samples, sample_rate: sr }).unwrap();
        path
    }

    #[test]
    fn full_chain_produces_48k_output_at_target_loudness() {
        let input = fixture_wav("in_16k.wav", 16000);
        let output = input.with_file_name("out_full.wav");
        let cfg = PipelineConfig { use_dfn: true, normalize: true, target_lufs: -18.0 };
        let stats = enhance_file(&input, &output, &cfg).unwrap();
        let out = read_wav_mono(&output).unwrap();
        assert_eq!(out.sample_rate, 48000);
        assert!(stats.rtf > 0.0);
        assert!((stats.input_secs - 2.0).abs() < 0.1);
        let lufs = crate::normalize::measure_lufs(&out.samples, 48000).unwrap();
        // DFN may attenuate after normalization measurement point? No: normalize is last.
        assert!((lufs - (-18.0)).abs() < 1.0, "got {lufs} LUFS");
    }

    #[test]
    fn stages_can_be_disabled() {
        let input = fixture_wav("in_48k.wav", 48000);
        let output = input.with_file_name("out_noop.wav");
        let cfg = PipelineConfig { use_dfn: false, normalize: false, target_lufs: -18.0 };
        enhance_file(&input, &output, &cfg).unwrap();
        let a = read_wav_mono(&input).unwrap();
        let b = read_wav_mono(&output).unwrap();
        assert_eq!(a.samples.len(), b.samples.len());
        for (x, y) in a.samples.iter().zip(b.samples.iter()) {
            assert!((x - y).abs() < 1e-6);
        }
    }

    #[test]
    fn unreadable_input_is_an_error_and_writes_nothing() {
        let tmpdir = tempfile::tempdir().unwrap();
        let out = tmpdir.path().join("never.wav");
        let cfg = PipelineConfig { use_dfn: false, normalize: false, target_lufs: -18.0 };
        assert!(enhance_file(std::path::Path::new("/nope.wav"), &out, &cfg).is_err());
        assert!(!out.exists(), "output must not exist after failure");
    }
}
