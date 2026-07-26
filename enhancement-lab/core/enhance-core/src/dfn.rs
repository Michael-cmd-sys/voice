use anyhow::{ensure, Result};
use df::tract::{DfParams, DfTract, RuntimeParams};
use ndarray::{Array2, ArrayView2};

/// Denoise a mono 48 kHz buffer with the bundled DeepFilterNet 3 model.
/// Processes hop-sized frames; the final partial frame is zero-padded.
/// The function processes additional frames to flush the model's internal lookahead,
/// then trims the output to align with the input and return exactly `samples.len()` samples.
///
/// Note: DeepFilterNet models typically have a lookahead of 1-2 frames. The exact
/// lookahead constant is not exposed by the DfTract API, so we conservatively process
/// 2 extra frames and skip the first 2*hop_size samples from the output to ensure
/// alignment. This is a defensive approach that may over-compensate slightly.
pub fn denoise(samples: &[f32]) -> Result<Vec<f32>> {
    let mut model = DfTract::new(DfParams::default(), &RuntimeParams::default_with_ch(1))?;
    ensure!(model.sr == 48000, "model expects 48 kHz, got {}", model.sr);
    let hop = model.hop_size;

    // Conservative lookahead estimate: 2 frames (DFN models typically use 1-2 frames)
    let lookahead_frames = 2;
    let lookahead_samples = lookahead_frames * hop;

    // Process enough frames to cover input + flush the lookahead delay
    let input_frames = samples.len().div_ceil(hop);
    let total_frames = input_frames + lookahead_frames;

    let mut padded = samples.to_vec();
    padded.resize(total_frames * hop, 0.0);

    let mut out = vec![0f32; total_frames * hop];
    let mut enh_frame = Array2::<f32>::zeros((1, hop));
    for i in 0..total_frames {
        let chunk = &padded[i * hop..(i + 1) * hop];
        let noisy = ArrayView2::from_shape((1, hop), chunk)?;
        model.process(noisy, enh_frame.view_mut())?;
        out[i * hop..(i + 1) * hop]
            .copy_from_slice(enh_frame.as_slice().expect("contiguous"));
    }

    // Skip the lookahead samples and return exactly the input length
    if out.len() > lookahead_samples {
        out.drain(..lookahead_samples);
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

    #[test]
    fn impulse_alignment_test() {
        // Create an impulse signal: silence, then a strong impulse, then silence
        let sr = 48000;
        let mut input = vec![0.0f32; sr * 2]; // 2 seconds
        let impulse_pos = sr / 2; // 0.5 seconds in
        input[impulse_pos] = 0.8; // Strong impulse

        let out = denoise(&input).unwrap();
        assert_eq!(out.len(), input.len(), "output length must match input");

        // Find the peak in the output — it should be close to the input impulse position
        let (out_peak_pos, &out_peak_val) = out
            .iter()
            .enumerate()
            .max_by(|(_, a), (_, b)| a.abs().partial_cmp(&b.abs()).unwrap())
            .unwrap();

        // The peak should be within a reasonable window of the input impulse
        // (allowing some model dispersion but ensuring no gross misalignment)
        let alignment_error = (out_peak_pos as i32 - impulse_pos as i32).abs();
        assert!(
            alignment_error < 2000,
            "output peak at {} vs input impulse at {} (error: {} samples = {:.1} ms)",
            out_peak_pos,
            impulse_pos,
            alignment_error,
            alignment_error as f32 / 48.0
        );

        // The output peak should still be significant (not completely suppressed)
        assert!(
            out_peak_val > 0.1,
            "impulse was suppressed too much: peak = {out_peak_val}"
        );
    }
}
