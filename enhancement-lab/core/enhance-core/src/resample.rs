use crate::audio::Audio;
use anyhow::Result;
use rubato::{
    Resampler, SincFixedIn, SincInterpolationParameters, SincInterpolationType, WindowFunction,
};

pub const TARGET_SR: u32 = 48000;

/// Resample mono audio to 48 kHz (DeepFilterNet's required rate). Passthrough if already 48 kHz.
pub fn to_48k(audio: &Audio) -> Result<Audio> {
    if audio.sample_rate == 0 {
        anyhow::bail!("cannot resample audio with zero sample rate");
    }
    if audio.sample_rate == TARGET_SR {
        return Ok(Audio { samples: audio.samples.clone(), sample_rate: TARGET_SR });
    }
    let ratio = TARGET_SR as f64 / audio.sample_rate as f64;
    let params = SincInterpolationParameters {
        sinc_len: 256,
        f_cutoff: 0.95,
        interpolation: SincInterpolationType::Linear,
        oversampling_factor: 256,
        window: WindowFunction::BlackmanHarris2,
    };
    let chunk = 1024;
    let mut resampler = SincFixedIn::<f32>::new(ratio, 2.0, params, chunk, 1)?;
    let expected_len = (audio.samples.len() as f64 * ratio).round() as usize;
    let mut out: Vec<f32> = Vec::with_capacity(expected_len + chunk);
    let mut pos = 0;
    while pos < audio.samples.len() {
        let needed = resampler.input_frames_next();
        let end = (pos + needed).min(audio.samples.len());
        let mut block = audio.samples[pos..end].to_vec();
        block.resize(needed, 0.0); // zero-pad the final partial block
        let result = resampler.process(&[block], None)?;
        out.extend_from_slice(&result[0]);
        pos = end;
    }
    // Trim to the exact expected length to remove filter ringing from zero-padded tail.
    out.truncate(expected_len);
    Ok(Audio { samples: out, sample_rate: TARGET_SR })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::Audio;
    use std::f32::consts::PI;

    fn sine(sr: u32, secs: f32, freq: f32) -> Vec<f32> {
        (0..(sr as f32 * secs) as usize)
            .map(|i| 0.5 * (2.0 * PI * freq * i as f32 / sr as f32).sin())
            .collect()
    }

    #[test]
    fn upsamples_16k_to_48k_with_correct_length() {
        let audio = Audio { samples: sine(16000, 1.0, 440.0), sample_rate: 16000 };
        let out = to_48k(&audio).unwrap();
        assert_eq!(out.sample_rate, 48000);
        // Length should be ~3x; allow small edge tolerance from resampler windowing.
        let expected = audio.samples.len() * 3;
        assert!(
            (out.samples.len() as i64 - expected as i64).abs() < 1000,
            "len {} vs expected ~{}",
            out.samples.len(),
            expected
        );
    }

    #[test]
    fn preserves_dominant_frequency() {
        // 440 Hz sine in must still be ~440 Hz out: count zero crossings.
        let audio = Audio { samples: sine(16000, 1.0, 440.0), sample_rate: 16000 };
        let out = to_48k(&audio).unwrap();
        let crossings = out
            .samples
            .windows(2)
            .filter(|w| w[0] < 0.0 && w[1] >= 0.0)
            .count();
        // ~440 positive-going crossings per second; resampler edges blur a few.
        assert!((430..=450).contains(&crossings), "got {crossings} crossings");
    }

    #[test]
    fn passthrough_when_already_48k() {
        let audio = Audio { samples: sine(48000, 0.1, 440.0), sample_rate: 48000 };
        let n = audio.samples.len();
        let out = to_48k(&audio).unwrap();
        assert_eq!(out.samples.len(), n);
        assert_eq!(out.sample_rate, 48000);
    }

    #[test]
    fn zero_sample_rate_is_rejected() {
        let audio = Audio { samples: vec![0.0; 100], sample_rate: 0 };
        let result = to_48k(&audio);
        assert!(result.is_err());
        assert!(result.unwrap_err().to_string().contains("zero sample rate"));
    }
}
