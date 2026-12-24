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

        try:
            raw_in.write_bytes(pcm.tobytes())
            proc = subprocess.run(
                [str(self.binary), str(raw_in), str(raw_out)], capture_output=True, text=True
            )
            if proc.returncode != 0:
                raise EnhancerError(f"rnnoise failed ({proc.returncode}): {proc.stderr.strip()}")
            denoised = np.frombuffer(raw_out.read_bytes(), dtype="<i2").astype(np.float32) / 32767
            sf.write(out_wav, denoised, 48000)
            return {}
        finally:
            # Ensure cleanup happens even on failure
            if raw_in.exists():
                raw_in.unlink()
            if raw_out.exists():
                raw_out.unlink()
