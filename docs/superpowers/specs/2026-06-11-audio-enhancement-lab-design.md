# Audio Enhancement Lab — Design

**Date:** 2026-06-11
**Status:** Approved
**Goal:** Build and empirically validate an on-device speech-enhancement chain (denoise + loudness normalization) before integrating it into the voice app. No UI work in this phase.

## Problem

Meeting/field recordings made on a phone are often unintelligible on playback: faint, distant speech buried in loud non-stationary noise (outdoors/wind, busy rooms/babble), sometimes with room reverb. The app needs to (1) make recordings clearly audible to a human listener and (2) not degrade — ideally improve — transcription accuracy.

## Decisions Made

| Decision | Choice | Rationale |
|---|---|---|
| Degradation profile | Low-SNR non-stationary noise + distance + some reverb | User's real scenarios: "under a tree", busy environments, distant speakers |
| Where/when processing runs | On-device, post-recording (not real-time) | Works offline, private, no latency budget → full-quality models |
| Trigger | On-demand per recording | Saves battery; user enhances only what they need (v1) |
| Enhancement approach | **Approach A:** DeepFilterNet 3 + EBU R128 loudness normalization | Best on-device quality for non-stationary noise; DFN3 is Rust-native; normalization fixes "too quiet" perceptually |
| Workbench stack | **Hybrid:** Rust processing core + Python eval harness | Every reported number comes from the exact code that ships on-device |
| Raw audio | Never modified; enhanced output is a separate file | Zero data risk; enables A/B against original; lets us choose raw vs enhanced as ASR input |

Approaches considered and rejected for v1:
- **B — RNNoise + AGC:** too weak on non-stationary noise (kept as an eval baseline).
- **C — + dereverb/super-resolution stage (VoiceFixer-class):** heaviest, immature on-device; revisit only if A's results are insufficient for distant speech.

## Architecture

Self-contained project at `enhancement-lab/` in this repo, independent of the Expo app. Two halves with a CLI contract between them:

```
enhancement-lab/
├── core/                    # Rust — production-bound processing chain
│   ├── enhance-core/        #   library crate
│   │   ├── dfn.rs           #   DeepFilterNet 3 inference (tract + bundled ONNX weights)
│   │   ├── normalize.rs     #   EBU R128 loudness normalization / AGC (ebur128 crate)
│   │   └── pipeline.rs      #   WAV in → resample 48k → DFN → normalize → WAV out
│   └── enhance-cli/         #   binary crate: `enhance <in.wav> <out.wav>` + flags
└── eval/                    # Python — metrics & orchestration only, never DSP
    ├── mixer.py             #   SNR mixing, RIR convolution, distance attenuation
    ├── datasets.py          #   fetch/prepare clean speech, noise, RIRs
    ├── enhancelab/
    │   └── runner.py        #   drive the Rust CLI across the experiment matrix
    ├── metrics.py           #   PESQ, STOI/ESTOI, SI-SDR, DNSMOS P.835
    ├── asr.py               #   Whisper transcription + WER
    └── report.py            #   aggregate → CSV + markdown tables + plots
```

**CLI contract:** `enhance <in.wav> <out.wav> [--no-dfn] [--no-normalize] [--target-lufs N] [--report-rtf]`
- `--report-rtf` prints real-time factor and peak RSS (mobile feasibility gate).
- Stage toggles enable ablation experiments (DFN-only, normalize-only, full chain).

Python invokes the CLI via subprocess. The boundary is the WAV files and exit codes — no shared in-process state.

## Data Flow (one experiment run)

```
clean speech ─┐
noise ────────┼─► mixer (SNR × reverb × distance) ─► noisy.wav  (+ clean ref kept)
RIR ──────────┘
                                                        │
                       ┌────────────────────────────────┤
                       ▼                                 ▼
              Rust CLI: enhance                   baseline (noisy, untouched)
                       │
                       ▼
                 enhanced.wav
                       │
        ┌──────────────┼───────────────┐
        ▼              ▼                ▼
   intrusive       DNSMOS          Whisper → WER
   (vs clean ref)  (no-ref)        (vs ground-truth text)
        └──────────────┴───────────────┘
                       ▼
              report.py → CSV + tables + plots
```

## Metrics

**Perceptual / signal quality** (does it sound better):
- Intrusive (clean reference available): PESQ (wideband), STOI/ESTOI, SI-SDR, segmental SNR.
- Non-intrusive: DNSMOS P.835 (SIG/BAK/OVRL) — required because real recordings have no clean reference.

**Transcription impact** (does it help ASR):
- ΔWER = WER(enhanced) − WER(noisy) against ground-truth transcripts.
- **Acceptance gate:** ΔWER ≤ 0 (enhancement must not hurt ASR) while perceptual metrics improve. This decides whether Whisper gets raw or enhanced audio in the app.

**Mobile feasibility:**
- Real-time factor (RTF) and peak memory from the Rust CLI. Gate: RTF comfortably < 1.0 on desktop CPU as a proxy; final check on-device later.

## Experiment Matrix

- SNR ∈ {−5, 0, 5, 10, 15} dB
- Reverb ∈ {dry, RT60≈0.3 s, RT60≈0.7 s}
- Scenario presets mapping to the user's real cases:
  - "under a tree" — wind/nature noise, low SNR
  - "busy room" — babble + reverb
  - "distant speaker" — attenuation + reverb
- Conditions compared: raw/noisy (no-op baseline), RNNoise (Approach B baseline), DFN-only, normalize-only, full chain (DFN + normalize).

## Datasets

- **Clean speech:** LibriSpeech `test-clean` subset (or VCTK).
- **Noise:** DEMAND + WHAM! + small curated outdoor set (wind, traffic, crowd/babble).
- **RIRs:** pyroomacoustics-generated + a few measured (BUT ReverbDB).
- **Standard benchmark:** VoiceBank-DEMAND for literature-comparable headline numbers.
- **Real recordings (optional):** user's own meeting audio under `data/real/` for DNSMOS + WER sanity checks.
- All dataset/audio dirs (`enhancement-lab/data/`, run outputs) are gitignored.

## Software Tests (distinct from experiments)

- **Rust:** WAV round-trip fidelity; normalization reaches target LUFS within tolerance; pipeline runs end-to-end on a small fixture; resampler correctness.
- **Python:** mixer achieves requested SNR within tolerance; metric wrappers return expected values on known inputs; WER computation on hand-checked pairs.
- A tiny bundled fixture set lets the full pipeline + eval run fast in CI without downloading datasets.

## Error Handling

- CLI: non-zero exit + stderr message on unreadable input, unsupported format, or inference failure; never writes a partial output file (write to temp, rename on success).
- Harness: a failed clip is logged and skipped, recorded in the report as a failure row; a run never silently drops data.

## Out of Scope (v1)

- Real-time/streaming enhancement
- Bandwidth extension / speech super-resolution (Approach C)
- Overlapping-speaker separation / diarization
- React Native app integration (separate follow-up project)
- Model training or fine-tuning (pretrained DeepFilterNet 3 weights only)
- Any UI work

## Success Criteria

1. Full chain beats noisy baseline and RNNoise baseline on DNSMOS OVRL and PESQ across the matrix, with the largest gains in the low-SNR non-stationary conditions.
2. ΔWER ≤ 0 for the configuration selected to feed ASR.
3. RTF < 1.0 with reasonable memory, demonstrating on-device feasibility.
4. A reproducible report (CSV + tables + plots) backs the decision of exactly which chain configuration ships in the app.
