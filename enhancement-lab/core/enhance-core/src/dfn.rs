use anyhow::{ensure, Result};
use df::tract::{DfParams, DfTract, RuntimeParams};
use ndarray::{Array2, ArrayView2};

/// Denoise a mono 48 kHz buffer with the bundled DeepFilterNet 3 model.
/// Processes hop-sized frames; the final partial frame is zero-padded and the
/// output is truncated back to the input length. The model's small constant
/// lookahead delay is NOT compensated here — the eval harness aligns via
/// cross-correlation before computing intrusive metrics.
pub fn denoise(samples: &[f32]) -> Result<Vec<f32>> {
    let mut model = DfTract::new(DfParams::default(), &RuntimeParams::default_with_ch(1))?;
    ensure!(model.sr == 48000, "model expects 48 kHz, got {}", model.sr);
    let hop = model.hop_size;

    let n_frames = samples.len().div_ceil(hop);
    let mut padded = samples.to_vec();
    padded.resize(n_frames * hop, 0.0);

    let mut out = vec![0f32; n_frames * hop];
    let mut enh_frame = Array2::<f32>::zeros((1, hop));
    for i in 0..n_frames {
        let chunk = &padded[i * hop..(i + 1) * hop];
        let noisy = ArrayView2::from_shape((1, hop), chunk)?;
        model.process(noisy, enh_frame.view_mut())?;
        out[i * hop..(i + 1) * hop]
            .copy_from_slice(enh_frame.as_slice().expect("contiguous"));
    }
    out.truncate(samples.len());
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    /// Speech-ish harmonic tone buried in white noise, 2 s @ 48 kHz.
    fn noisy_speech() -> Vec<f32> {
        let sr = 48000usize;
        let mut seed = 0x12345678u32;
        let mut rand = move || {
            // xorshift32 — deterministic noise, no rand dep needed
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            (seed as f32 / u32::MAX as f32) - 0.5
        };
        (0..sr * 2)
            .map(|i| {
                let t = i as f32 / sr as f32;
                let env = (2.0 * PI * 3.0 * t).sin().max(0.0); // syllable-rate envelope
                let speech = env
                    * (0.3 * (2.0 * PI * 150.0 * t).sin()
                        + 0.2 * (2.0 * PI * 300.0 * t).sin()
                        + 0.1 * (2.0 * PI * 450.0 * t).sin());
                speech + 0.2 * rand()
            })
            .collect()
    }

    #[test]
    fn output_has_same_length_and_is_finite() {
        let input = noisy_speech();
        let out = denoise(&input).unwrap();
        assert_eq!(out.len(), input.len());
        assert!(out.iter().all(|s| s.is_finite()));
    }

    #[test]
    fn output_differs_from_input_and_reduces_noise_energy() {
        let input = noisy_speech();
        let out = denoise(&input).unwrap();
        let diff: f32 = input.iter().zip(&out).map(|(a, b)| (a - b).abs()).sum();
        assert!(diff > 1.0, "output suspiciously identical to input");
        // Total energy should drop: the model removes broadband noise.
        let e_in: f32 = input.iter().map(|s| s * s).sum();
        let e_out: f32 = out.iter().map(|s| s * s).sum();
        assert!(e_out < e_in, "energy did not decrease: {e_out} >= {e_in}");
    }
}
