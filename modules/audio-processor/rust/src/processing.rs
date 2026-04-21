use hound::{WavReader, WavWriter, WavSpec, SampleFormat};
use rubato::{Resampler, SincFixedIn, SincInterpolationType, SincInterpolationParameters, WindowFunction};
use rustfft::{FftPlanner, num_complex::Complex};

pub fn process(input: &str, output: &str, target_sr: u32) -> Result<(), i32> {
    // Read WAV
    let mut reader = WavReader::open(input).map_err(|_| -2i32)?;
    let spec = reader.spec();
    let channels = spec.channels as usize;
    let source_sr = spec.sample_rate;

    // Decode to f32, mix to mono
    let samples_i16: Vec<i16> = reader.samples::<i16>()
        .collect::<Result<Vec<_>, _>>().map_err(|_| -3i32)?;
    let mono: Vec<f32> = samples_i16
        .chunks(channels)
        .map(|ch| ch.iter().map(|&s| s as f32 / 32768.0).sum::<f32>() / channels as f32)
        .collect();

    // Resample to target_sr if needed
    let resampled = if source_sr != target_sr {
        resample(mono, source_sr as usize, target_sr as usize).map_err(|_| -4i32)?
    } else {
        mono
    };

    // Spectral subtraction noise reduction
    let denoised = spectral_subtract(&resampled, target_sr as usize);

    // Normalize amplitude to peak 0.95
    let peak = denoised.iter().cloned().fold(0.0f32, f32::max).max(1e-6);
    let normalized: Vec<f32> = denoised.iter().map(|&s| s * (0.95 / peak)).collect();

    // Write output WAV
    let out_spec = WavSpec {
        channels: 1,
        sample_rate: target_sr,
        bits_per_sample: 16,
        sample_format: SampleFormat::Int,
    };
    let mut writer = WavWriter::create(output, out_spec).map_err(|_| -5i32)?;
    for s in normalized {
        let s16 = (s * 32767.0).clamp(-32768.0, 32767.0) as i16;
        writer.write_sample(s16).map_err(|_| -6i32)?;
    }
    writer.finalize().map_err(|_| -7i32)?;
    Ok(())
}

pub fn duration_ms(path: &str) -> Option<i64> {
    let reader = WavReader::open(path).ok()?;
    let spec = reader.spec();
    let duration = reader.duration();
    Some((duration as i64 * 1000) / spec.sample_rate as i64)
}

fn resample(input: Vec<f32>, from_sr: usize, to_sr: usize) -> Result<Vec<f32>, ()> {
    let params = SincInterpolationParameters {
        sinc_len: 256,
        f_cutoff: 0.95,
        interpolation: SincInterpolationType::Linear,
        oversampling_factor: 256,
        window: WindowFunction::BlackmanHarris2,
    };
    let mut resampler = SincFixedIn::<f32>::new(
        to_sr as f64 / from_sr as f64,
        2.0,
        params,
        input.len(),
        1,
    ).map_err(|_| ())?;
    let output = resampler.process(&[input], None).map_err(|_| ())?;
    Ok(output.into_iter().next().unwrap_or_default())
}

/// Simple spectral subtraction: estimate noise floor from first 0.1s, subtract from spectrum.
fn spectral_subtract(samples: &[f32], sr: usize) -> Vec<f32> {
    let frame = 1024usize;
    let noise_frames = (sr / 10).min(samples.len()) / frame;
    if noise_frames == 0 || samples.len() < frame {
        return samples.to_vec();
    }

    let mut planner = FftPlanner::<f32>::new();
    let fft = planner.plan_fft_forward(frame);
    let ifft = planner.plan_fft_inverse(frame);

    // Estimate noise magnitude spectrum from first noise_frames
    let mut noise_mag = vec![0.0f32; frame];
    for k in 0..noise_frames {
        let mut buf: Vec<Complex<f32>> = samples[k * frame..(k + 1) * frame]
            .iter().map(|&s| Complex::new(s, 0.0)).collect();
        fft.process(&mut buf);
        for (i, c) in buf.iter().enumerate() {
            noise_mag[i] += c.norm();
        }
    }
    for m in &mut noise_mag {
        *m /= noise_frames as f32;
    }

    // Process all frames with 50% overlap-add
    let hop = frame / 2;
    let mut output = vec![0.0f32; samples.len() + frame];
    let mut i = 0;
    while i + frame <= samples.len() {
        let mut buf: Vec<Complex<f32>> = samples[i..i + frame]
            .iter().map(|&s| Complex::new(s, 0.0)).collect();
        fft.process(&mut buf);
        for (j, c) in buf.iter_mut().enumerate() {
            let mag = (c.norm() - noise_mag[j] * 2.0).max(0.0);
            let phase = c.arg();
            *c = Complex::from_polar(mag, phase);
        }
        ifft.process(&mut buf);
        let scale = 1.0 / frame as f32;
        for (j, c) in buf.iter().enumerate() {
            output[i + j] += c.re * scale;
        }
        i += hop;
    }
    output.truncate(samples.len());
    output
}
