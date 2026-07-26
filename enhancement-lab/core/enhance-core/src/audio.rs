use anyhow::{bail, Context, Result};
use hound::{SampleFormat, WavReader, WavSpec, WavWriter};
use std::path::Path;

/// Mono audio buffer with its sample rate. The single in-memory audio type for the whole core.
pub struct Audio {
    pub samples: Vec<f32>,
    pub sample_rate: u32,
}

/// Read any WAV (16/24/32-bit int or 32-bit float, any channel count) as mono f32.
/// Multi-channel input is mixed down by averaging.
pub fn read_wav_mono(path: &Path) -> Result<Audio> {
    let mut reader =
        WavReader::open(path).with_context(|| format!("opening {}", path.display()))?;
    let spec = reader.spec();
    if spec.sample_rate == 0 {
        bail!("invalid WAV file: sample rate is zero");
    }
    let ch = spec.channels as usize;
    let interleaved: Vec<f32> = match (spec.sample_format, spec.bits_per_sample) {
        (SampleFormat::Float, 32) => reader.samples::<f32>().collect::<Result<_, _>>()?,
        (SampleFormat::Int, 8) => reader
            .samples::<u8>()
            .map(|s| s.map(|v| (v as f32 - 128.0) / 128.0))
            .collect::<Result<_, _>>()?,
        (SampleFormat::Int, 16) => reader
            .samples::<i16>()
            .map(|s| s.map(|v| v as f32 / 32768.0))
            .collect::<Result<_, _>>()?,
        (SampleFormat::Int, 24) => reader
            .samples::<i32>()
            .map(|s| s.map(|v| v as f32 / 8_388_608.0))
            .collect::<Result<_, _>>()?,
        (SampleFormat::Int, 32) => reader
            .samples::<i32>()
            .map(|s| s.map(|v| v as f32 / 2_147_483_648.0))
            .collect::<Result<_, _>>()?,
        (f, b) => bail!("unsupported wav format: {f:?} {b}-bit"),
    };
    let samples = if ch <= 1 {
        interleaved
    } else {
        interleaved
            .chunks_exact(ch)
            .map(|frame| frame.iter().sum::<f32>() / ch as f32)
            .collect()
    };
    Ok(Audio { samples, sample_rate: spec.sample_rate })
}

/// Write mono f32 audio as a 32-bit float WAV.
pub fn write_wav_mono(path: &Path, audio: &Audio) -> Result<()> {
    let spec = WavSpec {
        channels: 1,
        sample_rate: audio.sample_rate,
        bits_per_sample: 32,
        sample_format: SampleFormat::Float,
    };
    let mut writer =
        WavWriter::create(path, spec).with_context(|| format!("creating {}", path.display()))?;
    for &s in &audio.samples {
        writer.write_sample(s)?;
    }
    writer.finalize()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    fn sine(sr: u32, secs: f32, freq: f32) -> Vec<f32> {
        (0..(sr as f32 * secs) as usize)
            .map(|i| 0.5 * (2.0 * PI * freq * i as f32 / sr as f32).sin())
            .collect()
    }

    #[test]
    fn wav_round_trip_preserves_samples() {
        let dir = std::env::temp_dir().join("enhancelab_audio_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("rt.wav");
        let orig = Audio { samples: sine(48000, 0.5, 440.0), sample_rate: 48000 };
        write_wav_mono(&path, &orig).unwrap();
        let back = read_wav_mono(&path).unwrap();
        assert_eq!(back.sample_rate, 48000);
        assert_eq!(back.samples.len(), orig.samples.len());
        for (a, b) in back.samples.iter().zip(orig.samples.iter()) {
            assert!((a - b).abs() < 1e-6, "sample mismatch: {a} vs {b}");
        }
    }

    #[test]
    fn stereo_is_mixed_down_to_mono() {
        let dir = std::env::temp_dir().join("enhancelab_audio_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("stereo.wav");
        let spec = hound::WavSpec {
            channels: 2,
            sample_rate: 48000,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };
        let mut w = hound::WavWriter::create(&path, spec).unwrap();
        for _ in 0..1000 {
            w.write_sample(10000i16).unwrap();  // L
            w.write_sample(-10000i16).unwrap(); // R
        }
        w.finalize().unwrap();
        let audio = read_wav_mono(&path).unwrap();
        assert_eq!(audio.samples.len(), 1000);
        // L+R average ≈ 0
        assert!(audio.samples.iter().all(|s| s.abs() < 1e-3));
    }

    #[test]
    fn read_missing_file_errors() {
        assert!(read_wav_mono(std::path::Path::new("/nonexistent/nope.wav")).is_err());
    }

    #[test]
    fn zero_sample_rate_is_rejected() {
        use hound::WavWriter;
        let dir = std::env::temp_dir().join("enhancelab_audio_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("zero_sr.wav");
        // Manually craft a WAV header with zero sample rate
        let spec = hound::WavSpec {
            channels: 1,
            sample_rate: 0,
            bits_per_sample: 16,
            sample_format: hound::SampleFormat::Int,
        };
        let mut w = WavWriter::create(&path, spec).unwrap();
        w.write_sample(0i16).unwrap();
        w.finalize().unwrap();
        let result = read_wav_mono(&path);
        assert!(result.is_err());
        assert!(result.unwrap_err().to_string().contains("sample rate is zero"));
    }

    #[test]
    fn reads_8bit_pcm_correctly() {
        use hound::WavWriter;
        let dir = std::env::temp_dir().join("enhancelab_audio_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("8bit.wav");
        let spec = hound::WavSpec {
            channels: 1,
            sample_rate: 8000,
            bits_per_sample: 8,
            sample_format: hound::SampleFormat::Int,
        };
        let mut w = WavWriter::create(&path, spec).unwrap();
        // 8-bit PCM is unsigned: 128 = zero, 0 = -1.0, 255 = ~+1.0
        w.write_sample(128u8).unwrap(); // 0.0
        w.write_sample(0u8).unwrap();   // -1.0
        w.write_sample(255u8).unwrap(); // ~+0.992
        w.finalize().unwrap();
        let audio = read_wav_mono(&path).unwrap();
        assert_eq!(audio.sample_rate, 8000);
        assert_eq!(audio.samples.len(), 3);
        assert!((audio.samples[0] - 0.0).abs() < 1e-6);
        assert!((audio.samples[1] - (-1.0)).abs() < 1e-6);
        assert!((audio.samples[2] - (127.0 / 128.0)).abs() < 1e-6);
    }
}
