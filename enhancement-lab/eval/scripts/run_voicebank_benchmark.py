"""VoiceBank-DEMAND paired benchmark: enhance dataset noisy clips vs clean references.

Standard speech-enhancement benchmark — literature-comparable PESQ/STOI/SI-SDR.
Optional Whisper WER when transcripts exist and --asr is set.

Usage:
  uv run python scripts/download_voicebank_demand.py  # once
  uv run python scripts/run_voicebank_benchmark.py --limit 10
  uv run python scripts/run_voicebank_benchmark.py --asr  # slow; needs [asr] extra
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from enhancelab import asr, datasets, metrics, report
from enhancelab.enhancers import EnhanceCli, EnhancerError, NoOp, RNNoise

LAB = Path(__file__).resolve().parents[2]
EVAL = Path(__file__).resolve().parents[1]
CLI = LAB / "core" / "target" / "release" / "enhance"
RNNOISE = LAB / "models" / "rnnoise" / "examples" / "rnnoise_demo"
DNSMOS = LAB / "models" / "sig_bak_ovr.onnx"
DEFAULT_DATA = LAB / "data" / "voicebank_demand"


def _wav_index(root: Path) -> dict[str, Path]:
    return {p.stem: p for p in root.rglob("*.wav")}


def load_pairs(data_dir: Path) -> list[tuple[Path, Path, str | None]]:
    """Return (clean_wav, noisy_wav, transcript) sorted by stem."""
    clean_root = next((d for d in data_dir.iterdir() if d.is_dir() and "clean" in d.name.lower()), data_dir)
    noisy_root = next((d for d in data_dir.iterdir() if d.is_dir() and "noisy" in d.name.lower()), None)
    if noisy_root is None:
        raise FileNotFoundError(f"no noisy_testset folder under {data_dir}")

    clean = _wav_index(clean_root)
    noisy = _wav_index(noisy_root)
    stems = sorted(set(clean) & set(noisy))
    if not stems:
        raise FileNotFoundError(f"no paired wavs under {data_dir}")

    txt_root = next((d for d in data_dir.iterdir() if d.is_dir() and "txt" in d.name.lower()), None)
    pairs = []
    for stem in stems:
        transcript = None
        if txt_root:
            tp = txt_root / f"{stem}.txt"
            if not tp.exists():
                tp = next(txt_root.rglob(f"{stem}.txt"), None)
            if tp and tp.exists():
                transcript = tp.read_text().strip()
        pairs.append((clean[stem], noisy[stem], transcript))
    return pairs


def default_chains() -> list:
    assert CLI.exists(), f"build CLI: cd {LAB}/core && cargo build --release"
    chains: list = [
        NoOp(),
        EnhanceCli(CLI, dfn=False, normalize=True),
        EnhanceCli(CLI, dfn=True, normalize=False),
        EnhanceCli(CLI, dfn=True, normalize=True),
    ]
    if RNNOISE.exists():
        chains.insert(1, RNNoise(RNNOISE))
    return chains


def run_paired(
    pairs: list[tuple[Path, Path, str | None]],
    enhancers: list,
    out_dir: Path,
    *,
    compute_asr: bool = False,
    asr_model_size: str = "small",
    dnsmos_model: Path | None = None,
) -> pd.DataFrame:
    out_dir.mkdir(parents=True, exist_ok=True)
    scorer = None
    if dnsmos_model and dnsmos_model.exists():
        from enhancelab.dnsmos import DNSMOS

        scorer = DNSMOS(dnsmos_model)

    rows = []
    from tqdm import tqdm
    pbar = tqdm(total=len(pairs) * len(enhancers), desc="Benchmarking", unit="clip")
    
    for clean_path, noisy_path, transcript in pairs:
        clean, sr = sf.read(clean_path, dtype="float32")
        if clean.ndim > 1:
            clean = clean.mean(axis=1)
        for enh in enhancers:
            pbar.set_postfix({"clip": clean_path.stem[:10], "enh": enh.name})
            row = {
                "clip": clean_path.stem,
                "condition": "voicebank_demand",
                "chain": enh.name,
                "error": None,
                "pesq": np.nan,
                "estoi": np.nan,
                "si_sdr": np.nan,
                "seg_snr": np.nan,
                "dnsmos_sig": np.nan,
                "dnsmos_bak": np.nan,
                "dnsmos_ovrl": np.nan,
                "wer": np.nan,
                "rtf": np.nan,
            }
            out_path = out_dir / f"{clean_path.stem}__{enh.name}.wav"
            try:
                stats = enh.enhance(noisy_path, out_path)
                row["rtf"] = stats.get("rtf", np.nan)
                enhanced, enh_sr = sf.read(out_path, dtype="float32")
                if enhanced.ndim > 1:
                    enhanced = enhanced.mean(axis=1)
                if enh_sr != sr:
                    from scipy.signal import resample_poly

                    g = int(np.gcd(enh_sr, sr))
                    enhanced = resample_poly(enhanced, sr // g, enh_sr // g).astype(np.float32)
                ref, deg = metrics.align(clean, enhanced)
                row["pesq"] = metrics.compute_pesq(ref, deg, sr)
                row["estoi"] = metrics.compute_stoi(ref, deg, sr)
                row["si_sdr"] = metrics.si_sdr(ref, deg)
                row["seg_snr"] = metrics.seg_snr(ref, deg, sr)
                if scorer is not None:
                    d = scorer.score(deg, sr)
                    row["dnsmos_sig"] = d["sig"]
                    row["dnsmos_bak"] = d["bak"]
                    row["dnsmos_ovrl"] = d["ovrl"]
                if compute_asr and transcript:
                    hyp = asr.transcribe(out_path, asr_model_size)
                    row["wer"] = asr.wer(transcript, hyp)
            except EnhancerError as e:
                row["error"] = str(e)
            except Exception as e:
                row["error"] = str(e)
            rows.append(row)
            pbar.update(1)

    pbar.close()
    df = pd.DataFrame(rows)
    df.to_csv(out_dir / "results.csv", index=False)
    return df


def main() -> None:
    parser = argparse.ArgumentParser(description="VoiceBank-DEMAND paired benchmark")
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--out", type=Path, default=LAB / "runs" / "voicebank")
    parser.add_argument("--limit", type=int, default=0, help="max clips (0 = all)")
    parser.add_argument("--download", action="store_true", help="fetch dataset first")
    parser.add_argument("--asr", action="store_true", help="compute WER via Whisper")
    parser.add_argument("--no-dnsmos", action="store_true")
    args = parser.parse_args()

    if args.download or not args.data.exists():
        print(f"downloading VoiceBank-DEMAND → {args.data}")
        datasets.download_voicebank_demand(args.data)

    pairs = load_pairs(args.data)
    if args.limit > 0:
        pairs = pairs[: args.limit]
    print(f"clips: {len(pairs)}")

    df = run_paired(
        pairs,
        default_chains(),
        args.out,
        compute_asr=args.asr,
        dnsmos_model=None if args.no_dnsmos else DNSMOS,
    )
    report_path = report.render(df, args.out)
    print(f"\nreport → {report_path}")
    summary = report.summarize(df)
    if not summary.empty and ("pesq", "mean") in summary.columns:
        print(summary["pesq"].round(3))
    print(f"errors: {df['error'].notna().sum()} / {len(df)}")


if __name__ == "__main__":
    main()
