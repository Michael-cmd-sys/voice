use anyhow::Result;
use ebur128::{EbuR128, Mode};

/// Integrated loudness (LUFS) of a mono buffer per EBU R128 / ITU-R BS.1770.
pub fn measure_lufs(samples: &[f32], sample_rate: u32) -> Result<f64> {
    let mut meter = EbuR128::new(1, sample_rate, Mode::I)?;
    meter.add_frames_f32(samples)?;
    Ok(meter.loudness_global()?)
}

/// Apply constant gain so integrated loudness hits `target_lufs`, but never let the
/// sample peak exceed `peak_ceiling_dbfs`. Returns the applied gain in dB.
/// Silence (non-finite loudness) is returned unmodified with gain 0.
pub fn normalize_to_lufs(
    samples: &mut [f32],
    sample_rate: u32,
    target_lufs: f64,
    peak_ceiling_dbfs: f64,
) -> Result<f64> {
    let current = measure_lufs(samples, sample_rate)?;
    if !current.is_finite() {
        return Ok(0.0);
    }
    let mut gain_db = target_lufs - current;
    let peak = samples.iter().fold(0f32, |m, &s| m.max(s.abs()));
    if peak > 0.0 {
        let max_gain_db = peak_ceiling_dbfs - 20.0 * (peak as f64).log10();
        gain_db = gain_db.min(max_gain_db);
    }
    let gain = 10f64.powf(gain_db / 20.0) as f32;
    for s in samples.iter_mut() {
        *s *= gain;
    }
    Ok(gain_db)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    fn quiet_sine(sr: u32, secs: f32) -> Vec<f32> {
        // amplitude 0.01 ≈ -40 dBFS sine → very quiet, like a distant speaker
        (0..(sr as f32 * secs) as usize)
            .map(|i| 0.01 * (2.0 * PI * 440.0 * i as f32 / sr as f32).sin())
            .collect()
    }

    #[test]
    fn normalizes_quiet_signal_to_target_lufs() {
        let mut s = quiet_sine(48000, 3.0);
        let gain_db = normalize_to_lufs(&mut s, 48000, -18.0, -1.0).unwrap();
        assert!(gain_db > 10.0, "expected large positive gain, got {gain_db}");
        let after = measure_lufs(&s, 48000).unwrap();
        assert!((after - (-18.0)).abs() < 0.5, "after = {after} LUFS, want -18 ±0.5");
    }

    #[test]
    fn gain_is_capped_by_peak_ceiling() {
        // Signal with a single full-scale peak: gain must not push peak above ceiling.
        let mut s = quiet_sine(48000, 3.0);
        s[1000] = 0.9; // near-full-scale transient
        normalize_to_lufs(&mut s, 48000, -5.0, -1.0).unwrap(); // absurdly loud target
        let peak = s.iter().fold(0f32, |m, &v| m.max(v.abs()));
        let peak_db = 20.0 * (peak as f64).log10();
        assert!(peak_db <= -0.9, "peak {peak_db} dBFS exceeds -1 dBFS ceiling");
    }

    #[test]
    fn silence_is_left_untouched() {
        let mut s = vec![0.0f32; 48000];
        let gain_db = normalize_to_lufs(&mut s, 48000, -18.0, -1.0).unwrap();
        assert_eq!(gain_db, 0.0);
        assert!(s.iter().all(|&v| v == 0.0));
    }
}
