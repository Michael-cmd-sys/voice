# Audio Enhancement Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an on-device-bound speech-enhancement chain (DeepFilterNet 3 denoise + EBU R128 loudness normalization) in Rust, plus a Python evaluation harness that proves its performance with standard metrics (PESQ, STOI, SI-SDR, DNSMOS, ΔWER, RTF) before any app integration.

**Architecture:** Two halves under `enhancement-lab/`: a Rust cargo workspace (`core/`) containing the production-bound processing library and a CLI, and a Python package (`eval/`) that only orchestrates and measures — never does DSP. They communicate exclusively through the CLI contract: `enhance <in.wav> <out.wav> [flags]`.

**Tech Stack:** Rust (hound, rubato, ebur128, `deep_filter` git dep with tract runtime, clap, assert_cmd) · Python 3.11+ (numpy, scipy, soundfile, pesq, pystoi, jiwer, faster-whisper, onnxruntime, pyroomacoustics, pandas, matplotlib, pytest).

**Key facts verified up front (do not re-derive):**
- The crates.io `deep_filter` (0.2.5) is stale. Use the git dependency: `deep_filter = { git = "https://github.com/Rikorose/DeepFilterNet.git", tag = "v0.5.6", default-features = false, features = ["tract", "default-model"] }`. The library name is `df` (so `use df::tract::...`).
- API (from `libDF/src/tract.rs`): `DfParams::default()` loads the bundled DeepFilterNet3 model (requires `default-model` feature). `RuntimeParams::default_with_ch(channels: usize)`. `DfTract::new(dfp: DfParams, rp: &RuntimeParams) -> Result<Self>` with public fields `hop_size: usize`, `sr: usize`, `ch: usize`. `DfTract::process(&mut self, noisy: ArrayView2<f32>, enh: ArrayViewMut2<f32>) -> Result<f32>` processes exactly one hop; arrays are shaped `(channels, hop_size)`.
- DeepFilterNet operates at 48 kHz. All processing happens at 48 kHz mono; resample on ingest.
- DFN introduces a small constant output delay → metrics must cross-correlation-align enhanced vs reference (handled in `metrics.py::align`).
- `deep_filter` v0.5.6 uses `ndarray 0.15` — pin the same version in `enhance-core`.
- First `cargo build` is slow (compiles tract). This is normal.

---

## File Structure

```
enhancement-lab/
├── .gitignore                       # data/, runs/, target/, .venv/, __pycache__, models/
├── README.md                        # quickstart (written in Task 17)
├── core/                            # Rust workspace
│   ├── Cargo.toml                   # workspace manifest
│   ├── enhance-core/
│   │   ├── Cargo.toml
│   │   └── src/
│   │       ├── lib.rs               # module declarations + re-exports
│   │       ├── audio.rs             # WAV read/write, mono mixdown
│   │       ├── resample.rs          # 48 kHz conversion (rubato)
│   │       ├── normalize.rs         # EBU R128 loudness normalization
│   │       ├── dfn.rs               # DeepFilterNet 3 wrapper (frame loop)
│   │       └── pipeline.rs          # chain: read → resample → dfn → normalize → write
│   └── enhance-cli/
│       ├── Cargo.toml
│       ├── src/main.rs              # clap CLI, JSON stats output, atomic write
│       └── tests/cli.rs             # assert_cmd integration tests
└── eval/                            # Python harness
    ├── pyproject.toml
    ├── enhancelab/
    │   ├── __init__.py
    │   ├── mixer.py                 # SNR mixing, RIR convolution, attenuation
    │   ├── metrics.py               # align, SI-SDR, segSNR, PESQ, STOI wrappers
    │   ├── dnsmos.py                # DNSMOS P.835 (onnxruntime)
    │   ├── asr.py                   # faster-whisper transcribe + WER
    │   ├── datasets.py              # RIR generation, dataset download helpers
    │   ├── enhancers.py             # Enhancer protocol: NoOp, EnhanceCli, RNNoise
    │   ├── runner.py                # experiment matrix execution → results.csv
    │   └── report.py                # aggregate → markdown tables + plots
    ├── scripts/
    │   ├── build_rnnoise.sh         # build xiph/rnnoise baseline binary
    │   ├── download_dnsmos.py       # fetch sig_bak_ovr.onnx
    │   └── smoke.sh                 # end-to-end run on fixtures
    └── tests/
        ├── conftest.py              # synthesized speech-like + noise fixtures
        ├── test_mixer.py
        ├── test_metrics.py
        ├── test_dnsmos.py
        ├── test_asr.py
        ├── test_datasets.py
        ├── test_enhancers.py
        ├── test_runner.py
        └── test_report.py
```

All commands below run from `enhancement-lab/` subdirs as noted. Rust commands from `enhancement-lab/core/`, Python commands from `enhancement-lab/eval/` with the venv active.

---

### Task 1: Project scaffolding

**Files:**
- Create: `enhancement-lab/.gitignore`
- Create: `enhancement-lab/core/Cargo.toml`
- Create: `enhancement-lab/core/enhance-core/Cargo.toml`
- Create: `enhancement-lab/core/enhance-core/src/lib.rs`
- Create: `enhancement-lab/eval/pyproject.toml`
- Create: `enhancement-lab/eval/enhancelab/__init__.py`

- [ ] **Step 1: Create the directory skeleton and .gitignore**

`enhancement-lab/.gitignore`:
```gitignore
# build artifacts
core/target/
# python
eval/.venv/
__pycache__/
*.egg-info/
.pytest_cache/
# data & outputs — never commit audio datasets or run artifacts
data/
runs/
models/
*.onnx
```

- [ ] **Step 2: Create the cargo workspace**

`enhancement-lab/core/Cargo.toml`:
```toml
[workspace]
members = ["enhance-core", "enhance-cli"]
resolver = "2"

[profile.release]
lto = true
```

`enhancement-lab/core/enhance-core/Cargo.toml`:
```toml
[package]
name = "enhance-core"
version = "0.1.0"
edition = "2021"

[dependencies]
anyhow = "1"
hound = "3.5"
ndarray = "0.15"
rubato = "0.15"
ebur128 = "0.1"
deep_filter = { git = "https://github.com/Rikorose/DeepFilterNet.git", tag = "v0.5.6", default-features = false, features = ["tract", "default-model"] }
```

`enhancement-lab/core/enhance-core/src/lib.rs`:
```rust
pub mod audio;
pub mod resample;
pub mod normalize;
pub mod dfn;
pub mod pipeline;
```

Create empty placeholder modules so it compiles:
```bash
cd enhancement-lab/core
mkdir -p enhance-core/src
for m in audio resample normalize dfn pipeline; do touch enhance-core/src/$m.rs; done
```

Note: `enhance-cli` is a workspace member but doesn't exist until Task 7. To keep the workspace valid now, scaffold it minimally:

`enhancement-lab/core/enhance-cli/Cargo.toml`:
```toml
[package]
name = "enhance-cli"
version = "0.1.0"
edition = "2021"

[[bin]]
name = "enhance"
path = "src/main.rs"

[dependencies]
enhance-core = { path = "../enhance-core" }
anyhow = "1"
clap = { version = "4", features = ["derive"] }
serde_json = "1"

[dev-dependencies]
assert_cmd = "2"
predicates = "3"
tempfile = "3"
```

`enhancement-lab/core/enhance-cli/src/main.rs` (stub for now):
```rust
fn main() {
    eprintln!("not yet implemented");
    std::process::exit(2);
}
```

- [ ] **Step 3: Verify the workspace builds**

Run: `cd enhancement-lab/core && cargo build`
Expected: compiles successfully (first run is slow — it downloads and compiles tract and the bundled DFN3 model archive; several minutes is normal).

- [ ] **Step 4: Create the Python package skeleton**

`enhancement-lab/eval/pyproject.toml`:
```toml
[project]
name = "enhancelab"
version = "0.1.0"
requires-python = ">=3.11"
dependencies = [
    "numpy>=1.26",
    "scipy>=1.11",
    "soundfile>=0.12",
    "pesq>=0.0.4",
    "pystoi>=0.4",
    "jiwer>=3.0",
    "pandas>=2.1",
    "matplotlib>=3.8",
    "onnxruntime>=1.17",
    "pyroomacoustics>=0.7",
]

[project.optional-dependencies]
asr = ["faster-whisper>=1.0"]
dev = ["pytest>=8.0"]

[build-system]
requires = ["setuptools>=68"]
build-backend = "setuptools.build_meta"

[tool.setuptools.packages.find]
include = ["enhancelab*"]
```

`enhancement-lab/eval/enhancelab/__init__.py`:
```python
"""Evaluation harness for the audio enhancement lab. Orchestrates and measures; never does DSP."""
```

- [ ] **Step 5: Create venv and verify install**

```bash
cd enhancement-lab/eval
python3 -m venv .venv
.venv/bin/pip install -e ".[dev]"
.venv/bin/python -c "import enhancelab; print('ok')"
```
Expected: `ok`

- [ ] **Step 6: Commit**

```bash
git add enhancement-lab/
git commit -m "chore(lab): scaffold enhancement-lab workspace (rust core + python eval)"
```

---

### Task 2: Rust WAV I/O (read mono, write, mixdown)

**Files:**
- Modify: `enhancement-lab/core/enhance-core/src/audio.rs`
- Tests: inline `#[cfg(test)]` module in `audio.rs`

- [ ] **Step 1: Write the failing tests**

Append to `enhancement-lab/core/enhance-core/src/audio.rs`:
```rust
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
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-core audio`
Expected: COMPILE ERROR — `Audio`, `read_wav_mono`, `write_wav_mono` not found.

- [ ] **Step 3: Write the implementation**

Prepend to `enhancement-lab/core/enhance-core/src/audio.rs`:
```rust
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-core audio`
Expected: `test result: ok. 3 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/core/enhance-core/src/audio.rs
git commit -m "feat(lab): wav read/write with mono mixdown"
```

---

### Task 3: Rust resampling to 48 kHz

**Files:**
- Modify: `enhancement-lab/core/enhance-core/src/resample.rs`
- Tests: inline `#[cfg(test)]` module

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/core/enhance-core/src/resample.rs`:
```rust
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
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-core resample`
Expected: COMPILE ERROR — `to_48k` not found.

- [ ] **Step 3: Write the implementation**

Prepend to `resample.rs`:
```rust
use crate::audio::Audio;
use anyhow::Result;
use rubato::{
    Resampler, SincFixedIn, SincInterpolationParameters, SincInterpolationType, WindowFunction,
};

pub const TARGET_SR: u32 = 48000;

/// Resample mono audio to 48 kHz (DeepFilterNet's required rate). Passthrough if already 48 kHz.
pub fn to_48k(audio: &Audio) -> Result<Audio> {
    if audio.sample_rate == 0 {
        bail!("cannot resample audio with zero sample rate");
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
    let mut out: Vec<f32> = Vec::with_capacity((audio.samples.len() as f64 * ratio) as usize);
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
    Ok(Audio { samples: out, sample_rate: TARGET_SR })
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-core resample`
Expected: `test result: ok. 3 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/core/enhance-core/src/resample.rs
git commit -m "feat(lab): 48k resampling via rubato"
```

---

### Task 4: Rust loudness normalization (EBU R128)

**Files:**
- Modify: `enhancement-lab/core/enhance-core/src/normalize.rs`
- Tests: inline `#[cfg(test)]` module

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/core/enhance-core/src/normalize.rs`:
```rust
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-core normalize`
Expected: COMPILE ERROR — `normalize_to_lufs`, `measure_lufs` not found.

- [ ] **Step 3: Write the implementation**

Prepend to `normalize.rs`:
```rust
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-core normalize`
Expected: `test result: ok. 3 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/core/enhance-core/src/normalize.rs
git commit -m "feat(lab): EBU R128 loudness normalization with peak ceiling"
```

---

### Task 5: Rust DeepFilterNet 3 wrapper

**Files:**
- Modify: `enhancement-lab/core/enhance-core/src/dfn.rs`
- Tests: inline `#[cfg(test)]` module

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/core/enhance-core/src/dfn.rs`:
```rust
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-core dfn`
Expected: COMPILE ERROR — `denoise` not found.

- [ ] **Step 3: Write the implementation**

Prepend to `dfn.rs`:
```rust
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-core dfn`
Expected: `test result: ok. 2 passed` (model init takes a few seconds — fine).

If `ArrayView2::from_shape` or `DfTract` signatures fail to compile: open the pinned source at `~/.cargo/git/checkouts/deepfilternet-*/…/libDF/src/tract.rs` and adapt to the exact v0.5.6 signatures. Do not change the public `denoise(&[f32]) -> Result<Vec<f32>>` contract.

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/core/enhance-core/src/dfn.rs
git commit -m "feat(lab): DeepFilterNet 3 denoiser wrapper"
```

---

### Task 6: Rust pipeline (chain + stats)

**Files:**
- Modify: `enhancement-lab/core/enhance-core/src/pipeline.rs`
- Tests: inline `#[cfg(test)]` module

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/core/enhance-core/src/pipeline.rs`:
```rust
#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::{read_wav_mono, write_wav_mono, Audio};
    use std::f32::consts::PI;

    fn fixture_wav(name: &str, sr: u32) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join("enhancelab_pipeline_test");
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join(name);
        let samples: Vec<f32> = (0..(sr * 2) as usize)
            .map(|i| {
                let t = i as f32 / sr as f32;
                0.05 * (2.0 * PI * 220.0 * t).sin() + 0.02 * ((i % 97) as f32 / 97.0 - 0.5)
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
        let out = std::env::temp_dir().join("enhancelab_pipeline_test/never.wav");
        let cfg = PipelineConfig { use_dfn: false, normalize: false, target_lufs: -18.0 };
        assert!(enhance_file(std::path::Path::new("/nope.wav"), &out, &cfg).is_err());
        assert!(!out.exists(), "output must not exist after failure");
    }
}
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-core pipeline`
Expected: COMPILE ERROR — `PipelineConfig`, `enhance_file` not found.

- [ ] **Step 3: Write the implementation**

Prepend to `pipeline.rs`:
```rust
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

    let tmp = output.with_extension("part.wav");
    write_wav_mono(&tmp, &Audio { samples: work.samples, sample_rate: TARGET_SR })?;
    std::fs::rename(&tmp, output)
        .with_context(|| format!("renaming temp file to {}", output.display()))?;

    Ok(PipelineStats { rtf, input_secs, gain_db })
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-core pipeline`
Expected: `test result: ok. 3 passed`

- [ ] **Step 5: Run the full core test suite**

Run: `cd enhancement-lab/core && cargo test -p enhance-core`
Expected: all tests from Tasks 2–6 pass.

- [ ] **Step 6: Commit**

```bash
git add enhancement-lab/core/enhance-core/src/pipeline.rs
git commit -m "feat(lab): enhancement pipeline with atomic output and RTF stats"
```

---

### Task 7: CLI (`enhance`)

**Files:**
- Modify: `enhancement-lab/core/enhance-cli/src/main.rs`
- Create: `enhancement-lab/core/enhance-cli/tests/cli.rs`

The CLI contract (consumed by the Python harness — do not change without updating `enhancers.py`):
- `enhance <in.wav> <out.wav> [--no-dfn] [--no-normalize] [--target-lufs N] [--report-rtf]`
- Exit 0 on success; non-zero with a stderr message on any failure.
- With `--report-rtf`, print exactly one JSON line to stdout: `{"rtf": <float>, "input_secs": <float>, "gain_db": <float>, "peak_rss_kb": <int|null>}`.

- [ ] **Step 1: Write the failing integration tests**

`enhancement-lab/core/enhance-cli/tests/cli.rs`:
```rust
use assert_cmd::Command;
use predicates::prelude::*;
use std::f32::consts::PI;
use std::path::PathBuf;

fn fixture_wav(dir: &std::path::Path, name: &str) -> PathBuf {
    let path = dir.join(name);
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: 48000,
        bits_per_sample: 32,
        sample_format: hound::SampleFormat::Float,
    };
    let mut w = hound::WavWriter::create(&path, spec).unwrap();
    for i in 0..48000 {
        let t = i as f32 / 48000.0;
        w.write_sample(0.05 * (2.0 * PI * 220.0 * t).sin()).unwrap();
    }
    w.finalize().unwrap();
    path
}

#[test]
fn no_dfn_no_normalize_copies_audio_and_exits_zero() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args([input.to_str().unwrap(), output.to_str().unwrap(), "--no-dfn", "--no-normalize"])
        .assert()
        .success();
    assert!(output.exists());
}

#[test]
fn report_rtf_prints_json_stats() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    let assert = Command::cargo_bin("enhance")
        .unwrap()
        .args([
            input.to_str().unwrap(),
            output.to_str().unwrap(),
            "--no-dfn",
            "--report-rtf",
        ])
        .assert()
        .success();
    let stdout = String::from_utf8(assert.get_output().stdout.clone()).unwrap();
    let v: serde_json::Value = serde_json::from_str(stdout.trim()).expect("stdout must be JSON");
    assert!(v["rtf"].as_f64().unwrap() >= 0.0);
    assert!((v["input_secs"].as_f64().unwrap() - 1.0).abs() < 0.1);
}

#[test]
fn missing_input_exits_nonzero_with_stderr() {
    let dir = tempfile::tempdir().unwrap();
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args(["/definitely/missing.wav", output.to_str().unwrap()])
        .assert()
        .failure()
        .stderr(predicate::str::is_empty().not());
    assert!(!output.exists());
}

// Full-chain test: slower (loads DFN model). Run with `cargo test -- --ignored`.
#[test]
#[ignore]
fn full_chain_runs_end_to_end() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args([input.to_str().unwrap(), output.to_str().unwrap(), "--report-rtf"])
        .assert()
        .success();
    assert!(output.exists());
}
```

Add `hound = "3.5"` to `enhance-cli`'s `[dev-dependencies]`:
```toml
[dev-dependencies]
assert_cmd = "2"
predicates = "3"
tempfile = "3"
hound = "3.5"
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/core && cargo test -p enhance-cli`
Expected: FAIL — the stub binary exits 2 unconditionally.

- [ ] **Step 3: Write the implementation**

Replace `enhancement-lab/core/enhance-cli/src/main.rs`:
```rust
use anyhow::Result;
use clap::Parser;
use enhance_core::pipeline::{enhance_file, PipelineConfig};
use std::path::PathBuf;

/// Speech enhancement CLI: DeepFilterNet 3 denoise + EBU R128 loudness normalization.
#[derive(Parser)]
#[command(name = "enhance", version)]
struct Args {
    /// Input WAV (any rate/bit depth; multi-channel is mixed to mono)
    input: PathBuf,
    /// Output WAV (mono, 48 kHz, 32-bit float), written atomically
    output: PathBuf,
    /// Skip the DeepFilterNet denoising stage
    #[arg(long)]
    no_dfn: bool,
    /// Skip the loudness normalization stage
    #[arg(long)]
    no_normalize: bool,
    /// Loudness target in LUFS
    #[arg(long, default_value_t = -18.0, allow_hyphen_values = true)]
    target_lufs: f64,
    /// Print a single JSON line with rtf / input_secs / gain_db / peak_rss_kb
    #[arg(long)]
    report_rtf: bool,
}

/// Peak resident set size in kB (Linux: VmHWM from /proc/self/status; None elsewhere).
fn peak_rss_kb() -> Option<u64> {
    let status = std::fs::read_to_string("/proc/self/status").ok()?;
    status
        .lines()
        .find(|l| l.starts_with("VmHWM:"))?
        .split_whitespace()
        .nth(1)?
        .parse()
        .ok()
}

fn main() {
    if let Err(e) = run() {
        eprintln!("error: {e:#}");
        std::process::exit(1);
    }
}

fn run() -> Result<()> {
    let args = Args::parse();
    let cfg = PipelineConfig {
        use_dfn: !args.no_dfn,
        normalize: !args.no_normalize,
        target_lufs: args.target_lufs,
    };
    let stats = enhance_file(&args.input, &args.output, &cfg)?;
    if args.report_rtf {
        println!(
            "{}",
            serde_json::json!({
                "rtf": stats.rtf,
                "input_secs": stats.input_secs,
                "gain_db": stats.gain_db,
                "peak_rss_kb": peak_rss_kb(),
            })
        );
    }
    Ok(())
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/core && cargo test -p enhance-cli`
Expected: `3 passed; 1 ignored`

Run the ignored full-chain test once: `cargo test -p enhance-cli -- --ignored`
Expected: `1 passed`

- [ ] **Step 5: Build the release binary (used by the Python harness)**

Run: `cd enhancement-lab/core && cargo build --release`
Expected: binary at `enhancement-lab/core/target/release/enhance`

- [ ] **Step 6: Commit**

```bash
git add enhancement-lab/core/enhance-cli/
git commit -m "feat(lab): enhance CLI with stage toggles, JSON stats, atomic output"
```

---

### Task 8: Python test fixtures (conftest)

**Files:**
- Create: `enhancement-lab/eval/tests/conftest.py`
- Create: `enhancement-lab/eval/tests/__init__.py` (empty)

- [ ] **Step 1: Write conftest with synthesized fixtures**

`enhancement-lab/eval/tests/conftest.py`:
```python
"""Shared fixtures: deterministic synthesized 'speech' and noise so tests never need datasets."""
import numpy as np
import pytest
import soundfile as sf

SR = 48000


def synth_speech(secs: float = 3.0, sr: int = SR) -> np.ndarray:
    """Harmonic tone with a syllable-rate envelope — speech-like for signal tests."""
    t = np.arange(int(secs * sr)) / sr
    env = np.clip(np.sin(2 * np.pi * 3.0 * t), 0, None)
    sig = env * (
        0.3 * np.sin(2 * np.pi * 150 * t)
        + 0.2 * np.sin(2 * np.pi * 300 * t)
        + 0.1 * np.sin(2 * np.pi * 450 * t)
    )
    return sig.astype(np.float32)


def synth_noise(secs: float = 3.0, sr: int = SR, seed: int = 7) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return (0.1 * rng.standard_normal(int(secs * sr))).astype(np.float32)


@pytest.fixture
def speech() -> np.ndarray:
    return synth_speech()


@pytest.fixture
def noise() -> np.ndarray:
    return synth_noise()


@pytest.fixture
def speech_wav(tmp_path, speech):
    path = tmp_path / "speech.wav"
    sf.write(path, speech, SR)
    return path


@pytest.fixture
def noisy_wav(tmp_path, speech, noise):
    path = tmp_path / "noisy.wav"
    sf.write(path, speech + noise, SR)
    return path
```

- [ ] **Step 2: Verify pytest collects cleanly**

Run: `cd enhancement-lab/eval && .venv/bin/pytest --collect-only -q`
Expected: `no tests ran` (no test files yet) with no errors.

- [ ] **Step 3: Commit**

```bash
git add enhancement-lab/eval/tests/
git commit -m "test(lab): synthesized speech/noise fixtures"
```

---

### Task 9: Mixer (SNR mixing, RIR convolution, attenuation)

**Files:**
- Create: `enhancement-lab/eval/enhancelab/mixer.py`
- Create: `enhancement-lab/eval/tests/test_mixer.py`

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/eval/tests/test_mixer.py`:
```python
import numpy as np
import pytest
from enhancelab import mixer


def snr_db(signal: np.ndarray, noise: np.ndarray) -> float:
    return 10 * np.log10(np.mean(signal**2) / np.mean(noise**2))


@pytest.mark.parametrize("target", [-5.0, 0.0, 5.0, 15.0])
def test_mix_achieves_requested_snr_exactly(speech, noise, target):
    noisy, scaled_noise = mixer.mix_at_snr(speech, noise, target)
    assert noisy.shape == speech.shape
    np.testing.assert_allclose(noisy, speech + scaled_noise, atol=1e-7)
    assert abs(snr_db(speech, scaled_noise) - target) < 1e-6


def test_short_noise_is_tiled(speech):
    short = np.ones(1000, dtype=np.float32) * 0.1
    noisy, scaled = mixer.mix_at_snr(speech, short, 10.0)
    assert len(scaled) == len(speech)
    assert len(noisy) == len(speech)


def test_apply_rir_preserves_length(speech):
    rir = np.zeros(4800, dtype=np.float32)
    rir[0] = 1.0
    rir[2400] = 0.5  # one echo at 50 ms
    out = mixer.apply_rir(speech, rir)
    assert out.shape == speech.shape
    # identity tap means output correlates strongly with input
    c = np.corrcoef(out, speech)[0, 1]
    assert c > 0.5


def test_attenuate_db(speech):
    out = mixer.attenuate_db(speech, 20.0)
    ratio = np.sqrt(np.mean(out**2) / np.mean(speech**2))
    assert abs(20 * np.log10(ratio) + 20.0) < 1e-6
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_mixer.py -q`
Expected: FAIL — `ModuleNotFoundError`/`AttributeError` on `enhancelab.mixer`.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/mixer.py`:
```python
"""Construct degraded test signals: additive noise at exact SNR, reverb, distance attenuation."""
import numpy as np
from scipy.signal import fftconvolve


def mix_at_snr(clean: np.ndarray, noise: np.ndarray, snr_db: float):
    """Mix noise into clean at exactly `snr_db`. Returns (noisy, scaled_noise).

    Noise shorter than clean is tiled; longer is trimmed. Scaling is exact
    (deterministic), so tests can assert tight tolerances.
    """
    if len(noise) < len(clean):
        reps = int(np.ceil(len(clean) / len(noise)))
        noise = np.tile(noise, reps)
    noise = noise[: len(clean)].astype(np.float32)
    p_clean = float(np.mean(clean**2))
    p_noise = float(np.mean(noise**2))
    if p_noise == 0.0:
        raise ValueError("noise signal is silent")
    scale = np.sqrt(p_clean / (p_noise * 10 ** (snr_db / 10)))
    scaled = (scale * noise).astype(np.float32)
    return (clean + scaled).astype(np.float32), scaled


def apply_rir(signal: np.ndarray, rir: np.ndarray) -> np.ndarray:
    """Convolve with a room impulse response; output trimmed to input length."""
    out = fftconvolve(signal, rir, mode="full")[: len(signal)]
    return out.astype(np.float32)


def attenuate_db(signal: np.ndarray, db: float) -> np.ndarray:
    """Reduce level by `db` (positive = quieter) — models speaker distance."""
    return (signal * 10 ** (-db / 20)).astype(np.float32)
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_mixer.py -q`
Expected: `7 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/mixer.py enhancement-lab/eval/tests/test_mixer.py
git commit -m "feat(lab): mixer with exact SNR, RIR convolution, attenuation"
```

---

### Task 10: Intrusive metrics (align, SI-SDR, segSNR, PESQ, STOI)

**Files:**
- Create: `enhancement-lab/eval/enhancelab/metrics.py`
- Create: `enhancement-lab/eval/tests/test_metrics.py`

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/eval/tests/test_metrics.py`:
```python
import numpy as np
from enhancelab import metrics
from tests.conftest import SR


def test_align_recovers_known_shift(speech):
    shifted = np.concatenate([np.zeros(960, dtype=np.float32), speech])[: len(speech)]
    ref, deg = metrics.align(speech, shifted, max_shift=4800)
    # after alignment, correlation should be near-perfect
    c = np.corrcoef(ref, deg)[0, 1]
    assert c > 0.99


def test_si_sdr_perfect_reconstruction_is_high(speech):
    assert metrics.si_sdr(speech, speech * 0.5) > 50  # scale-invariant


def test_si_sdr_orders_degradation(speech, noise):
    slightly = speech + 0.01 * noise[: len(speech)]
    badly = speech + 1.0 * noise[: len(speech)]
    assert metrics.si_sdr(speech, slightly) > metrics.si_sdr(speech, badly)


def test_pesq_clean_beats_noisy(speech, noise):
    noisy = speech + noise
    clean_score = metrics.compute_pesq(speech, speech, SR)
    noisy_score = metrics.compute_pesq(speech, noisy, SR)
    assert clean_score > noisy_score
    assert 1.0 <= noisy_score <= clean_score <= 4.64


def test_stoi_clean_beats_noisy(speech, noise):
    noisy = speech + noise
    assert metrics.compute_stoi(speech, speech, SR) > metrics.compute_stoi(speech, noisy, SR)


def test_seg_snr_orders_degradation(speech, noise):
    slightly = speech + 0.01 * noise
    badly = speech + noise
    assert metrics.seg_snr(speech, slightly, SR) > metrics.seg_snr(speech, badly, SR)
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_metrics.py -q`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/metrics.py`:
```python
"""Intrusive speech-quality metrics. All take (reference, degraded) float32 arrays.

Reference and degraded must be the same sample rate; call align() first —
DeepFilterNet introduces a small constant delay that would wreck these metrics.
"""
import numpy as np
from pesq import pesq as _pesq
from pystoi import stoi as _stoi
from scipy.signal import correlate, correlation_lags, resample_poly


def align(ref: np.ndarray, deg: np.ndarray, max_shift: int = 4800):
    """Shift `deg` to best-align with `ref` via cross-correlation (±max_shift samples).
    Returns (ref, deg) trimmed to equal length."""
    n = min(len(ref), len(deg))
    corr = correlate(deg[:n], ref[:n], mode="full")
    lags = correlation_lags(n, n, mode="full")
    window = np.abs(lags) <= max_shift
    lag = int(lags[window][np.argmax(corr[window])])
    if lag > 0:
        deg = deg[lag:]
    elif lag < 0:
        deg = np.concatenate([np.zeros(-lag, dtype=deg.dtype), deg])
    n = min(len(ref), len(deg))
    return ref[:n], deg[:n]


def si_sdr(ref: np.ndarray, est: np.ndarray) -> float:
    """Scale-invariant signal-to-distortion ratio (dB)."""
    ref = ref - ref.mean()
    est = est - est.mean()
    alpha = float(np.dot(est, ref) / np.dot(ref, ref))
    target = alpha * ref
    distortion = est - target
    return float(10 * np.log10(np.sum(target**2) / max(np.sum(distortion**2), 1e-12)))


def seg_snr(ref: np.ndarray, deg: np.ndarray, sr: int, frame_ms: float = 30.0) -> float:
    """Segmental SNR (dB), clamped to [-10, 35] per frame, averaged over active frames."""
    n = int(sr * frame_ms / 1000)
    scores = []
    for i in range(0, min(len(ref), len(deg)) - n, n):
        r, d = ref[i : i + n], deg[i : i + n]
        p_sig = np.sum(r**2)
        if p_sig < 1e-8:  # skip silent frames
            continue
        p_err = max(float(np.sum((r - d) ** 2)), 1e-12)
        scores.append(np.clip(10 * np.log10(p_sig / p_err), -10.0, 35.0))
    return float(np.mean(scores)) if scores else 0.0


def _to_16k(x: np.ndarray, sr: int) -> np.ndarray:
    if sr == 16000:
        return x
    g = np.gcd(sr, 16000)
    return resample_poly(x, 16000 // g, sr // g).astype(np.float32)


def compute_pesq(ref: np.ndarray, deg: np.ndarray, sr: int) -> float:
    """Wideband PESQ (ITU-T P.862.2), computed at 16 kHz."""
    return float(_pesq(16000, _to_16k(ref, sr), _to_16k(deg, sr), "wb"))


def compute_stoi(ref: np.ndarray, deg: np.ndarray, sr: int, extended: bool = True) -> float:
    """(E)STOI intelligibility at 16 kHz."""
    return float(_stoi(_to_16k(ref, sr), _to_16k(deg, sr), 16000, extended=extended))
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_metrics.py -q`
Expected: `6 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/metrics.py enhancement-lab/eval/tests/test_metrics.py
git commit -m "feat(lab): intrusive metrics with cross-correlation alignment"
```

---

### Task 11: DNSMOS (non-intrusive quality)

**Files:**
- Create: `enhancement-lab/eval/enhancelab/dnsmos.py`
- Create: `enhancement-lab/eval/scripts/download_dnsmos.py`
- Create: `enhancement-lab/eval/tests/test_dnsmos.py`

- [ ] **Step 1: Write the download script**

`enhancement-lab/eval/scripts/download_dnsmos.py`:
```python
"""Fetch the DNSMOS P.835 ONNX model from microsoft/DNS-Challenge into models/."""
import urllib.request
from pathlib import Path

URL = "https://github.com/microsoft/DNS-Challenge/raw/master/DNSMOS/DNSMOS/sig_bak_ovr.onnx"
DEST = Path(__file__).resolve().parents[2] / "models" / "sig_bak_ovr.onnx"

if __name__ == "__main__":
    DEST.parent.mkdir(parents=True, exist_ok=True)
    if DEST.exists():
        print(f"already present: {DEST}")
    else:
        print(f"downloading {URL} ...")
        urllib.request.urlretrieve(URL, DEST)
        print(f"saved to {DEST} ({DEST.stat().st_size // 1024} kB)")
```

Run it: `cd enhancement-lab/eval && .venv/bin/python scripts/download_dnsmos.py`
Expected: model saved under `enhancement-lab/models/` (gitignored).

- [ ] **Step 2: Write the failing tests**

`enhancement-lab/eval/tests/test_dnsmos.py`:
```python
from pathlib import Path

import numpy as np
import pytest
from tests.conftest import SR, synth_speech, synth_noise

MODEL = Path(__file__).resolve().parents[2] / "models" / "sig_bak_ovr.onnx"

pytestmark = pytest.mark.skipif(not MODEL.exists(), reason="DNSMOS model not downloaded")


def test_scores_are_in_mos_range():
    from enhancelab.dnsmos import DNSMOS

    scorer = DNSMOS(MODEL)
    res = scorer.score(synth_speech(secs=4.0), SR)
    for key in ("sig", "bak", "ovrl"):
        assert 0.5 <= res[key] <= 5.0, f"{key}={res[key]}"


def test_noisy_audio_scores_worse_background():
    from enhancelab.dnsmos import DNSMOS

    scorer = DNSMOS(MODEL)
    clean = synth_speech(secs=4.0)
    noisy = clean + 3.0 * synth_noise(secs=4.0)
    assert scorer.score(noisy, SR)["bak"] < scorer.score(clean, SR)["bak"]
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_dnsmos.py -q`
Expected: FAIL — `enhancelab.dnsmos` missing (or all skipped if Step 1 was not run — run Step 1 first).

- [ ] **Step 4: Write the implementation**

`enhancement-lab/eval/enhancelab/dnsmos.py`:
```python
"""DNSMOS P.835 — non-intrusive MOS estimation (SIG/BAK/OVRL).

Port of microsoft/DNS-Challenge DNSMOS/dnsmos_local.py inference path.
NOTE FOR IMPLEMENTER: before finalizing this task, fetch
https://github.com/microsoft/DNS-Challenge/blob/master/DNSMOS/dnsmos_local.py
and verify the polynomial coefficients and windowing below still match upstream.
"""
from pathlib import Path

import numpy as np
import onnxruntime as ort
from scipy.signal import resample_poly

INPUT_LENGTH_SEC = 9.01
SR_DNSMOS = 16000


class DNSMOS:
    def __init__(self, model_path: Path):
        self.session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])
        # MOS mapping polynomials from dnsmos_local.py (non-personalized P.835)
        self.p_sig = np.poly1d([-0.08397278, 1.22083953, 0.0052439])
        self.p_bak = np.poly1d([-0.13166888, 1.60915514, -0.39604546])
        self.p_ovr = np.poly1d([-0.06766283, 1.11546468, 0.04602535])

    def score(self, audio: np.ndarray, sr: int) -> dict:
        """Return {'sig','bak','ovrl'} MOS estimates averaged over 9.01 s hops."""
        if sr != SR_DNSMOS:
            g = np.gcd(sr, SR_DNSMOS)
            audio = resample_poly(audio, SR_DNSMOS // g, sr // g)
        audio = audio.astype(np.float32)
        win = int(INPUT_LENGTH_SEC * SR_DNSMOS)
        if len(audio) < win:  # repeat short clips, as upstream does
            audio = np.tile(audio, int(np.ceil(win / len(audio))))[:win]
        hops = max(1, int(np.floor(len(audio) / SR_DNSMOS)) - int(INPUT_LENGTH_SEC) + 1)
        sig, bak, ovr = [], [], []
        for h in range(hops):
            seg = audio[h * SR_DNSMOS : h * SR_DNSMOS + win]
            if len(seg) < win:
                break
            inp = {self.session.get_inputs()[0].name: seg[np.newaxis, :]}
            raw_sig, raw_bak, raw_ovr = self.session.run(None, inp)[0][0]
            sig.append(self.p_sig(raw_sig))
            bak.append(self.p_bak(raw_bak))
            ovr.append(self.p_ovr(raw_ovr))
        return {"sig": float(np.mean(sig)), "bak": float(np.mean(bak)), "ovrl": float(np.mean(ovr))}
```

- [ ] **Step 5: Verify coefficients against upstream**

Fetch `https://raw.githubusercontent.com/microsoft/DNS-Challenge/master/DNSMOS/dnsmos_local.py` and compare: polynomial coefficients, input length (9.01 s), hop logic, and the output tensor ordering (`sig, bak, ovr`). Fix any mismatch in `dnsmos.py` before proceeding.

- [ ] **Step 6: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_dnsmos.py -q`
Expected: `2 passed`

- [ ] **Step 7: Commit**

```bash
git add enhancement-lab/eval/enhancelab/dnsmos.py enhancement-lab/eval/scripts/download_dnsmos.py enhancement-lab/eval/tests/test_dnsmos.py
git commit -m "feat(lab): DNSMOS P.835 non-intrusive scoring"
```

---

### Task 12: ASR + WER

**Files:**
- Create: `enhancement-lab/eval/enhancelab/asr.py`
- Create: `enhancement-lab/eval/tests/test_asr.py`

- [ ] **Step 1: Write the failing tests** (WER math only — no model download in unit tests)

`enhancement-lab/eval/tests/test_asr.py`:
```python
from enhancelab import asr


def test_wer_identical_is_zero():
    assert asr.wer("the quick brown fox", "the quick brown fox") == 0.0


def test_wer_normalizes_case_and_punctuation():
    assert asr.wer("The quick, brown fox!", "the quick brown fox") == 0.0


def test_wer_counts_substitutions():
    # 1 substitution out of 4 words
    assert abs(asr.wer("the quick brown fox", "the quick brown dog") - 0.25) < 1e-9


def test_wer_empty_hypothesis_is_one():
    assert asr.wer("hello world", "") == 1.0
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_asr.py -q`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/asr.py`:
```python
"""Whisper transcription (faster-whisper) and WER computation (jiwer)."""
from pathlib import Path

import jiwer

_NORMALIZE = jiwer.Compose(
    [
        jiwer.ToLowerCase(),
        jiwer.RemovePunctuation(),
        jiwer.RemoveMultipleSpaces(),
        jiwer.Strip(),
        jiwer.ReduceToListOfListOfWords(),
    ]
)


def wer(reference: str, hypothesis: str) -> float:
    """Word error rate with standard text normalization. Empty hypothesis vs non-empty ref = 1.0."""
    if not reference.strip():
        raise ValueError("reference transcript is empty")
    if not hypothesis.strip():
        return 1.0
    return float(
        jiwer.wer(
            reference,
            hypothesis,
            reference_transform=_NORMALIZE,
            hypothesis_transform=_NORMALIZE,
        )
    )


_model_cache: dict = {}


def transcribe(wav_path: Path, model_size: str = "small") -> str:
    """Transcribe a WAV with faster-whisper (CPU int8). Model is cached per size.
    Requires the [asr] extra: pip install -e '.[asr]'"""
    from faster_whisper import WhisperModel

    if model_size not in _model_cache:
        _model_cache[model_size] = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _info = _model_cache[model_size].transcribe(str(wav_path), language="en")
    return " ".join(seg.text.strip() for seg in segments).strip()
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_asr.py -q`
Expected: `4 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/asr.py enhancement-lab/eval/tests/test_asr.py
git commit -m "feat(lab): whisper transcription + normalized WER"
```

---

### Task 13: Datasets (RIR generation + download helpers)

**Files:**
- Create: `enhancement-lab/eval/enhancelab/datasets.py`
- Create: `enhancement-lab/eval/tests/test_datasets.py`

- [ ] **Step 1: Write the failing tests** (RIR generation only — downloads are not unit-tested)

`enhancement-lab/eval/tests/test_datasets.py`:
```python
import numpy as np
from enhancelab import datasets


def test_generated_rir_is_plausible():
    rir = datasets.generate_rir(rt60=0.3, fs=48000)
    assert rir.ndim == 1
    assert len(rir) > 1000  # at least some tail
    assert np.argmax(np.abs(rir)) < len(rir) // 2  # direct path near the start
    assert np.all(np.isfinite(rir))


def test_higher_rt60_gives_longer_tail():
    short = datasets.generate_rir(rt60=0.3, fs=48000)
    long_ = datasets.generate_rir(rt60=0.7, fs=48000)

    def tail_energy_ratio(r):
        half = len(r) // 2
        return np.sum(r[half:] ** 2) / np.sum(r**2)

    assert len(long_) > len(short)
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_datasets.py -q`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/datasets.py`:
```python
"""Dataset acquisition and RIR synthesis.

Primary benchmark: VoiceBank-DEMAND test set (48 kHz, paired clean/noisy + transcripts)
— literature-standard for speech enhancement AND gives ground truth for WER.
"""
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import pyroomacoustics as pra

DATA = Path(__file__).resolve().parents[2] / "data"

VOICEBANK_FILES = {
    # Edinburgh DataShare, handle 10283/2791 (Valentini-Botinhao et al.)
    "clean_testset_wav.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/clean_testset_wav.zip",
    "noisy_testset_wav.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/noisy_testset_wav.zip",
    "testset_txt.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/testset_txt.zip",
}


def generate_rir(
    rt60: float,
    fs: int = 48000,
    room_dim=(6.0, 5.0, 3.0),
    src=(1.0, 1.5, 1.5),
    mic=(4.5, 3.5, 1.2),
) -> np.ndarray:
    """Simulate a shoebox-room impulse response with the requested RT60 (Sabine)."""
    e_absorption, max_order = pra.inverse_sabine(rt60, room_dim)
    room = pra.ShoeBox(
        room_dim, fs=fs, materials=pra.Material(e_absorption), max_order=max_order
    )
    room.add_source(list(src))
    room.add_microphone(list(mic))
    room.compute_rir()
    return np.asarray(room.rir[0][0], dtype=np.float32)


def download_voicebank_demand(dest: Path | None = None) -> Path:
    """Download + extract the VoiceBank-DEMAND test set (~200 MB). Idempotent."""
    dest = dest or DATA / "voicebank_demand"
    dest.mkdir(parents=True, exist_ok=True)
    for fname, url in VOICEBANK_FILES.items():
        zpath = dest / fname
        marker = dest / (fname + ".extracted")
        if marker.exists():
            continue
        if not zpath.exists():
            print(f"downloading {fname} ...")
            urllib.request.urlretrieve(url, zpath)
        print(f"extracting {fname} ...")
        with zipfile.ZipFile(zpath) as z:
            z.extractall(dest)
        marker.touch()
        zpath.unlink()  # reclaim disk
    return dest


def save_rir_bank(out_dir: Path | None = None) -> dict[str, Path]:
    """Generate the experiment's RIRs (RT60 0.3 s and 0.7 s) and save as .npy files."""
    out_dir = out_dir or DATA / "rirs"
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {}
    for rt60 in (0.3, 0.7):
        p = out_dir / f"rir_rt60_{rt60}.npy"
        if not p.exists():
            np.save(p, generate_rir(rt60))
        paths[f"rt60_{rt60}"] = p
    return paths
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_datasets.py -q`
Expected: `2 passed` (pyroomacoustics simulation takes a few seconds).

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/datasets.py enhancement-lab/eval/tests/test_datasets.py
git commit -m "feat(lab): RIR synthesis + VoiceBank-DEMAND download helper"
```

---

### Task 14: Enhancer backends (NoOp, EnhanceCli, RNNoise baseline)

**Files:**
- Create: `enhancement-lab/eval/enhancelab/enhancers.py`
- Create: `enhancement-lab/eval/scripts/build_rnnoise.sh`
- Create: `enhancement-lab/eval/tests/test_enhancers.py`

- [ ] **Step 1: Write the RNNoise build script**

`enhancement-lab/eval/scripts/build_rnnoise.sh`:
```bash
#!/usr/bin/env bash
# Build the xiph/rnnoise demo binary used as the Approach-B baseline.
set -euo pipefail
LAB_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
BUILD_DIR="$LAB_DIR/models/rnnoise"
if [ -x "$BUILD_DIR/examples/rnnoise_demo" ]; then
    echo "already built: $BUILD_DIR/examples/rnnoise_demo"
    exit 0
fi
git clone --depth 1 https://github.com/xiph/rnnoise "$BUILD_DIR"
cd "$BUILD_DIR"
./autogen.sh
./configure
make -j"$(nproc)"
echo "built: $BUILD_DIR/examples/rnnoise_demo"
```

Run: `chmod +x enhancement-lab/eval/scripts/build_rnnoise.sh && enhancement-lab/eval/scripts/build_rnnoise.sh`
Expected: binary at `enhancement-lab/models/rnnoise/examples/rnnoise_demo` (gitignored). If autotools are missing, install (`sudo pacman -S autoconf automake libtool` on this machine) — the RNNoise tests below skip when the binary is absent, so this never blocks the suite.

- [ ] **Step 2: Write the failing tests**

`enhancement-lab/eval/tests/test_enhancers.py`:
```python
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

from enhancelab import enhancers

CLI = Path(__file__).resolve().parents[2] / "core" / "target" / "release" / "enhance"
RNNOISE = Path(__file__).resolve().parents[2] / "models" / "rnnoise" / "examples" / "rnnoise_demo"


def test_noop_copies_file(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    stats = enhancers.NoOp().enhance(noisy_wav, out)
    a, _ = sf.read(noisy_wav)
    b, _ = sf.read(out)
    np.testing.assert_allclose(a, b)
    assert stats == {}


@pytest.mark.skipif(not CLI.exists(), reason="release CLI not built")
def test_cli_enhancer_runs_and_reports_stats(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    enh = enhancers.EnhanceCli(CLI, dfn=False, normalize=True)  # fast path
    stats = enh.enhance(noisy_wav, out)
    assert out.exists()
    assert "rtf" in stats and stats["rtf"] >= 0.0


@pytest.mark.skipif(not CLI.exists(), reason="release CLI not built")
def test_cli_enhancer_raises_on_failure(tmp_path):
    enh = enhancers.EnhanceCli(CLI)
    with pytest.raises(enhancers.EnhancerError):
        enh.enhance(tmp_path / "missing.wav", tmp_path / "out.wav")


@pytest.mark.skipif(not RNNOISE.exists(), reason="rnnoise not built")
def test_rnnoise_enhancer_produces_output(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    enhancers.RNNoise(RNNOISE).enhance(noisy_wav, out)
    b, sr = sf.read(out)
    assert sr == 48000
    assert len(b) > 0
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_enhancers.py -q`
Expected: FAIL — module missing.

- [ ] **Step 4: Write the implementation**

`enhancement-lab/eval/enhancelab/enhancers.py`:
```python
"""Enhancer backends. Each maps (in_wav, out_wav) -> stats dict.

This module is the ONLY place that knows how to invoke processing —
the runner treats all backends identically.
"""
import json
import shutil
import subprocess
from pathlib import Path
from typing import Protocol

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly


class EnhancerError(RuntimeError):
    pass


class Enhancer(Protocol):
    name: str

    def enhance(self, in_wav: Path, out_wav: Path) -> dict: ...


class NoOp:
    """Baseline: the untouched noisy signal."""

    name = "noisy"

    def enhance(self, in_wav: Path, out_wav: Path) -> dict:
        shutil.copyfile(in_wav, out_wav)
        return {}


class EnhanceCli:
    """Our Rust chain via the CLI contract (Task 7)."""

    def __init__(self, cli_path: Path, dfn: bool = True, normalize: bool = True,
                 target_lufs: float = -18.0):
        self.cli = Path(cli_path)
        self.dfn, self.normalize, self.target_lufs = dfn, normalize, target_lufs
        parts = []
        if dfn:
            parts.append("dfn")
        if normalize:
            parts.append("norm")
        self.name = "+".join(parts) if parts else "passthrough"

    def enhance(self, in_wav: Path, out_wav: Path) -> dict:
        cmd = [str(self.cli), str(in_wav), str(out_wav),
               "--target-lufs", str(self.target_lufs), "--report-rtf"]
        if not self.dfn:
            cmd.append("--no-dfn")
        if not self.normalize:
            cmd.append("--no-normalize")
        proc = subprocess.run(cmd, capture_output=True, text=True)
        if proc.returncode != 0:
            raise EnhancerError(f"enhance CLI failed ({proc.returncode}): {proc.stderr.strip()}")
        return json.loads(proc.stdout.strip())


class RNNoise:
    """Approach-B baseline: xiph/rnnoise demo binary (raw 48 kHz s16le mono)."""

    name = "rnnoise"

    def __init__(self, binary: Path):
        self.binary = Path(binary)

    def enhance(self, in_wav: Path, out_wav: Path) -> dict:
        audio, sr = sf.read(in_wav, dtype="float32")
        if audio.ndim > 1:
            audio = audio.mean(axis=1)
        if sr != 48000:
            g = int(np.gcd(sr, 48000))
            audio = resample_poly(audio, 48000 // g, sr // g).astype(np.float32)
        pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
        raw_in = out_wav.with_suffix(".in.raw")
        raw_out = out_wav.with_suffix(".out.raw")
        raw_in.write_bytes(pcm.tobytes())
        proc = subprocess.run(
            [str(self.binary), str(raw_in), str(raw_out)], capture_output=True, text=True
        )
        if proc.returncode != 0:
            raise EnhancerError(f"rnnoise failed ({proc.returncode}): {proc.stderr.strip()}")
        denoised = np.frombuffer(raw_out.read_bytes(), dtype="<i2").astype(np.float32) / 32767
        sf.write(out_wav, denoised, 48000)
        raw_in.unlink()
        raw_out.unlink()
        return {}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_enhancers.py -q`
Expected: `4 passed` (or some skipped if CLI/rnnoise not built — build them, then all 4 must pass).

- [ ] **Step 6: Commit**

```bash
git add enhancement-lab/eval/enhancelab/enhancers.py enhancement-lab/eval/scripts/build_rnnoise.sh enhancement-lab/eval/tests/test_enhancers.py
git commit -m "feat(lab): enhancer backends — noop, rust CLI, rnnoise baseline"
```

---

### Task 15: Experiment runner

**Files:**
- Create: `enhancement-lab/eval/enhancelab/runner.py`
- Create: `enhancement-lab/eval/tests/test_runner.py`

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/eval/tests/test_runner.py`:
```python
import numpy as np
import pandas as pd
import soundfile as sf

from enhancelab import runner
from enhancelab.enhancers import NoOp
from tests.conftest import SR, synth_speech, synth_noise


def make_clips(tmp_path, n=2):
    clips = []
    for i in range(n):
        p = tmp_path / f"clean_{i}.wav"
        sf.write(p, synth_speech(secs=2.0), SR)
        clips.append(runner.Clip(clean_wav=p, transcript="the quick brown fox"))
    return clips


def test_run_matrix_produces_complete_results(tmp_path):
    clips = make_clips(tmp_path)
    conditions = [
        runner.Condition(name="snr5_dry", snr_db=5.0, rir=None, atten_db=0.0),
        runner.Condition(name="snr0_dry", snr_db=0.0, rir=None, atten_db=0.0),
    ]
    noise = synth_noise(secs=2.0)
    df = runner.run_matrix(
        clips, conditions, [NoOp()], noise, out_dir=tmp_path / "runs", compute_asr=False
    )
    assert isinstance(df, pd.DataFrame)
    assert len(df) == 2 * 2 * 1  # clips × conditions × enhancers
    for col in ("clip", "condition", "chain", "pesq", "estoi", "si_sdr", "seg_snr"):
        assert col in df.columns
    assert df["pesq"].notna().all()


def test_failed_clip_is_recorded_not_dropped(tmp_path):
    class Exploder:
        name = "exploder"

        def enhance(self, i, o):
            raise RuntimeError("boom")

    clips = make_clips(tmp_path, n=1)
    conditions = [runner.Condition(name="snr5_dry", snr_db=5.0, rir=None, atten_db=0.0)]
    df = runner.run_matrix(
        clips, conditions, [Exploder()], synth_noise(secs=2.0),
        out_dir=tmp_path / "runs", compute_asr=False,
    )
    assert len(df) == 1
    assert df.iloc[0]["error"] == "boom"
    assert np.isnan(df.iloc[0]["pesq"])
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_runner.py -q`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/runner.py`:
```python
"""Run the experiment matrix: clips × degradation conditions × enhancement chains.

Per cell: degrade clean clip → enhance → metrics vs clean reference → one row.
A failure in any cell is recorded in the row (error column) and never aborts the run.
"""
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd
import soundfile as sf

from . import metrics, mixer


@dataclass
class Clip:
    clean_wav: Path
    transcript: str | None = None


@dataclass
class Condition:
    name: str
    snr_db: float
    rir: np.ndarray | None  # room impulse response, applied to speech before mixing
    atten_db: float  # distance attenuation applied to speech before mixing


def degrade(clean: np.ndarray, cond: Condition, noise: np.ndarray) -> np.ndarray:
    """Apply reverb → distance attenuation → additive noise at target SNR."""
    speech = clean
    if cond.rir is not None:
        speech = mixer.apply_rir(speech, cond.rir)
    if cond.atten_db:
        speech = mixer.attenuate_db(speech, cond.atten_db)
    noisy, _ = mixer.mix_at_snr(speech, noise, cond.snr_db)
    return noisy


def run_matrix(
    clips: list[Clip],
    conditions: list[Condition],
    enhancers: list,
    noise: np.ndarray,
    out_dir: Path,
    compute_asr: bool = False,
    dnsmos_model: Path | None = None,
    asr_model_size: str = "small",
) -> pd.DataFrame:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    scorer = None
    if dnsmos_model is not None:
        from .dnsmos import DNSMOS

        scorer = DNSMOS(dnsmos_model)

    rows = []
    for clip in clips:
        clean, sr = sf.read(clip.clean_wav, dtype="float32")
        for cond in conditions:
            noisy = degrade(clean, cond, noise)
            noisy_path = out_dir / f"{clip.clean_wav.stem}__{cond.name}__noisy.wav"
            sf.write(noisy_path, noisy, sr)
            for enh in enhancers:
                row = {
                    "clip": clip.clean_wav.stem,
                    "condition": cond.name,
                    "chain": enh.name,
                    "error": None,
                    "pesq": np.nan, "estoi": np.nan, "si_sdr": np.nan, "seg_snr": np.nan,
                    "dnsmos_sig": np.nan, "dnsmos_bak": np.nan, "dnsmos_ovrl": np.nan,
                    "wer": np.nan, "rtf": np.nan,
                }
                out_path = out_dir / f"{clip.clean_wav.stem}__{cond.name}__{enh.name}.wav"
                try:
                    stats = enh.enhance(noisy_path, out_path)
                    row["rtf"] = stats.get("rtf", np.nan)
                    enhanced, enh_sr = sf.read(out_path, dtype="float32")
                    if enh_sr != sr:
                        from scipy.signal import resample_poly

                        g = int(np.gcd(enh_sr, sr))
                        enhanced = resample_poly(enhanced, sr // g, enh_sr // g).astype(
                            np.float32
                        )
                    ref, deg = metrics.align(clean, enhanced)
                    row["pesq"] = metrics.compute_pesq(ref, deg, sr)
                    row["estoi"] = metrics.compute_stoi(ref, deg, sr)
                    row["si_sdr"] = metrics.si_sdr(ref, deg)
                    row["seg_snr"] = metrics.seg_snr(ref, deg, sr)
                    if scorer is not None:
                        d = scorer.score(deg, sr)
                        row["dnsmos_sig"], row["dnsmos_bak"], row["dnsmos_ovrl"] = (
                            d["sig"], d["bak"], d["ovrl"],
                        )
                    if compute_asr and clip.transcript:
                        from . import asr

                        row["wer"] = asr.wer(
                            clip.transcript, asr.transcribe(out_path, asr_model_size)
                        )
                except Exception as e:  # record, never abort the matrix
                    row["error"] = str(e)
                rows.append(row)
    df = pd.DataFrame(rows)
    df.to_csv(out_dir / "results.csv", index=False)
    return df
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_runner.py -q`
Expected: `2 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/runner.py enhancement-lab/eval/tests/test_runner.py
git commit -m "feat(lab): experiment matrix runner with per-cell failure isolation"
```

---

### Task 16: Report generation

**Files:**
- Create: `enhancement-lab/eval/enhancelab/report.py`
- Create: `enhancement-lab/eval/tests/test_report.py`

- [ ] **Step 1: Write the failing tests**

`enhancement-lab/eval/tests/test_report.py`:
```python
import numpy as np
import pandas as pd

from enhancelab import report


def fake_results() -> pd.DataFrame:
    rows = []
    for cond in ("snr0_dry", "snr5_dry"):
        for chain, pesq in (("noisy", 1.5), ("dfn+norm", 2.5)):
            for clip in ("a", "b"):
                rows.append(
                    {
                        "clip": clip, "condition": cond, "chain": chain, "error": None,
                        "pesq": pesq + np.random.default_rng(0).normal(0, 0.01),
                        "estoi": 0.8, "si_sdr": 10.0, "seg_snr": 5.0,
                        "dnsmos_sig": 3.0, "dnsmos_bak": 3.5, "dnsmos_ovrl": 3.2,
                        "wer": 0.1, "rtf": 0.3,
                    }
                )
    return pd.DataFrame(rows)


def test_summary_aggregates_mean_per_condition_chain():
    summary = report.summarize(fake_results())
    assert ("snr0_dry", "dfn+norm") in summary.index
    assert summary.loc[("snr0_dry", "dfn+norm"), ("pesq", "mean")] > \
           summary.loc[("snr0_dry", "noisy"), ("pesq", "mean")]


def test_render_writes_markdown_and_plots(tmp_path):
    df = fake_results()
    report.render(df, tmp_path)
    md = (tmp_path / "report.md").read_text()
    assert "dfn+norm" in md and "pesq" in md
    assert (tmp_path / "pesq_by_condition.png").exists()


def test_error_rows_are_reported_separately(tmp_path):
    df = fake_results()
    df.loc[0, "error"] = "boom"
    df.loc[0, "pesq"] = np.nan
    report.render(df, tmp_path)
    md = (tmp_path / "report.md").read_text()
    assert "boom" in md  # failures must be visible, never silently dropped
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_report.py -q`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the implementation**

`enhancement-lab/eval/enhancelab/report.py`:
```python
"""Aggregate results.csv into a human-readable report: markdown tables + plots."""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # headless
import matplotlib.pyplot as plt
import pandas as pd

METRICS = ["pesq", "estoi", "si_sdr", "seg_snr", "dnsmos_ovrl", "wer", "rtf"]


def summarize(df: pd.DataFrame) -> pd.DataFrame:
    """Mean/std of every metric, grouped by (condition, chain)."""
    ok = df[df["error"].isna()]
    present = [m for m in METRICS if m in ok.columns]
    return ok.groupby(["condition", "chain"])[present].agg(["mean", "std"])


def render(df: pd.DataFrame, out_dir: Path) -> Path:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    summary = summarize(df)

    lines = ["# Enhancement Lab Report", "", "## Summary (mean ± std per condition × chain)", ""]
    flat = summary.copy()
    flat.columns = [f"{m}_{s}" for m, s in flat.columns]
    lines.append(flat.round(3).to_markdown())

    failures = df[df["error"].notna()]
    lines += ["", f"## Failures ({len(failures)})", ""]
    if len(failures):
        lines.append(failures[["clip", "condition", "chain", "error"]].to_markdown(index=False))
    else:
        lines.append("none")

    report_path = out_dir / "report.md"
    report_path.write_text("\n".join(lines) + "\n")

    # one bar chart per headline metric: conditions on x, one bar group per chain
    ok = df[df["error"].isna()]
    for metric in ("pesq", "dnsmos_ovrl", "wer"):
        if metric not in ok.columns or ok[metric].isna().all():
            continue
        pivot = ok.pivot_table(index="condition", columns="chain", values=metric, aggfunc="mean")
        ax = pivot.plot.bar(rot=30, figsize=(8, 4), title=metric)
        ax.figure.tight_layout()
        ax.figure.savefig(out_dir / f"{metric}_by_condition.png", dpi=120)
        plt.close(ax.figure)

    return report_path
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd enhancement-lab/eval && .venv/bin/pytest tests/test_report.py -q`
Expected: `3 passed`

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/eval/enhancelab/report.py enhancement-lab/eval/tests/test_report.py
git commit -m "feat(lab): report generation — summary tables, failure list, plots"
```

---

### Task 17: End-to-end smoke script + README

**Files:**
- Create: `enhancement-lab/eval/scripts/smoke.sh`
- Create: `enhancement-lab/eval/scripts/run_smoke_matrix.py`
- Create: `enhancement-lab/README.md`

- [ ] **Step 1: Write the smoke matrix script**

`enhancement-lab/eval/scripts/run_smoke_matrix.py`:
```python
"""Tiny end-to-end run on synthesized fixtures: proves the whole stack works
(CLI + mixer + metrics + report) in under a minute, no datasets needed."""
import sys
from pathlib import Path

import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from enhancelab import datasets, report, runner
from enhancelab.enhancers import EnhanceCli, NoOp
from tests.conftest import SR, synth_noise, synth_speech

LAB = Path(__file__).resolve().parents[2]
CLI = LAB / "core" / "target" / "release" / "enhance"
OUT = LAB / "runs" / "smoke"

if __name__ == "__main__":
    assert CLI.exists(), f"build the CLI first: cd {LAB}/core && cargo build --release"
    OUT.mkdir(parents=True, exist_ok=True)

    clip_path = OUT / "clean_fixture.wav"
    sf.write(clip_path, synth_speech(secs=3.0), SR)
    clips = [runner.Clip(clean_wav=clip_path)]

    rir = datasets.generate_rir(rt60=0.3)
    conditions = [
        runner.Condition(name="snr0_dry", snr_db=0.0, rir=None, atten_db=0.0),
        runner.Condition(name="snr5_reverb", snr_db=5.0, rir=rir, atten_db=6.0),
    ]
    chains = [
        NoOp(),
        EnhanceCli(CLI, dfn=False, normalize=True),
        EnhanceCli(CLI, dfn=True, normalize=False),
        EnhanceCli(CLI, dfn=True, normalize=True),
    ]
    dnsmos_model = LAB / "models" / "sig_bak_ovr.onnx"
    df = runner.run_matrix(
        clips, conditions, chains, synth_noise(secs=3.0), OUT,
        dnsmos_model=dnsmos_model if dnsmos_model.exists() else None,
    )
    path = report.render(df, OUT)
    print(f"\nsmoke run complete → {path}")
    print(df[["condition", "chain", "pesq", "si_sdr", "rtf", "error"]].to_string(index=False))
```

`enhancement-lab/eval/scripts/smoke.sh`:
```bash
#!/usr/bin/env bash
# Full-stack smoke test: build, unit tests, tiny matrix run.
set -euo pipefail
LAB="$(cd "$(dirname "$0")/../.." && pwd)"
echo "== rust tests =="
(cd "$LAB/core" && cargo test)
echo "== rust release build =="
(cd "$LAB/core" && cargo build --release)
echo "== python tests =="
(cd "$LAB/eval" && .venv/bin/pytest -q)
echo "== smoke matrix =="
(cd "$LAB/eval" && .venv/bin/python scripts/run_smoke_matrix.py)
```

- [ ] **Step 2: Run the smoke script**

Run: `chmod +x enhancement-lab/eval/scripts/smoke.sh && enhancement-lab/eval/scripts/smoke.sh`
Expected: all Rust tests pass, all Python tests pass, smoke matrix prints a per-row table where:
- `dfn+norm` rows have **higher `pesq` and `si_sdr`** than `noisy` rows for the same condition,
- all `rtf` values are **< 1.0**,
- `error` column is empty.

If `dfn+norm` does NOT beat `noisy` on the fixtures, debug before committing — likely an alignment problem (check `metrics.align` max_shift) or a sample-rate mismatch.

- [ ] **Step 3: Write the README**

`enhancement-lab/README.md`:
```markdown
# Enhancement Lab

Speech-enhancement chain (DeepFilterNet 3 + EBU R128 normalization) with an
evaluation harness. See `docs/superpowers/specs/2026-06-11-audio-enhancement-lab-design.md`.

## Layout
- `core/` — Rust: production-bound processing library + `enhance` CLI
- `eval/` — Python: metrics, experiment matrix, reporting (never does DSP)
- `data/`, `models/`, `runs/` — gitignored artifacts

## Quickstart
```bash
# rust
cd core && cargo test && cargo build --release
# python
cd ../eval && python3 -m venv .venv && .venv/bin/pip install -e ".[dev,asr]"
.venv/bin/python scripts/download_dnsmos.py
scripts/build_rnnoise.sh          # optional baseline
.venv/bin/pytest
scripts/smoke.sh                  # full-stack smoke run
```

## Real experiments
1. `.venv/bin/python -c "from enhancelab.datasets import download_voicebank_demand; download_voicebank_demand()"`
2. Build a matrix script over VoiceBank clean test WAVs + your noise files using
   `runner.run_matrix` (see `scripts/run_smoke_matrix.py` as the template).
3. Reports land in `runs/<name>/report.md`.

## CLI contract
`enhance <in.wav> <out.wav> [--no-dfn] [--no-normalize] [--target-lufs N] [--report-rtf]`
— exit 0 + atomic output on success; `--report-rtf` prints one JSON line of stats.
```

- [ ] **Step 4: Run the full verification one last time**

Run: `enhancement-lab/eval/scripts/smoke.sh`
Expected: green end-to-end.

- [ ] **Step 5: Commit**

```bash
git add enhancement-lab/
git commit -m "feat(lab): e2e smoke script and README"
```

---

## Success Criteria Recap (from the spec)

After all tasks, the lab must demonstrate on the smoke fixtures (and later, real datasets):
1. `dfn+norm` > `noisy` on PESQ / DNSMOS OVRL. (RNNoise comparison is deferred to the full VoiceBank-DEMAND benchmark campaign.)
2. ΔWER ≤ 0 for the chain selected to feed ASR (measured on VoiceBank-DEMAND with `compute_asr=True`).
3. RTF < 1.0 on desktop CPU.
4. `runs/<name>/report.md` documents the decision of which chain configuration ships.

The full VoiceBank-DEMAND + scenario-matrix campaign (the spec's experiment matrix: SNR {−5,0,5,10,15} × reverb {dry,0.3,0.7} × scenario presets) is run AFTER this plan completes, using the tooling it builds. That campaign is an experiment, not software — it needs no new code beyond a matrix script modeled on `run_smoke_matrix.py`. The `dfn+norm` > `rnnoise` comparison is evaluated during this benchmark campaign, where RNNoise is included as a baseline enhancer.
