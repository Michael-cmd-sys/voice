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
            noisy_path = out_dir / f"{clip.clean_wav.stem}__{cond.name}__degraded.wav"
            sf.write(noisy_path, noisy, sr)
            for enh in enhancers:
                row = {
                    "clip": clip.clean_wav.stem,
                    "condition": cond.name,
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
                            d["sig"],
                            d["bak"],
                            d["ovrl"],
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
