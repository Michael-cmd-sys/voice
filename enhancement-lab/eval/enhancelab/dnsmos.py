"""DNSMOS P.835 — non-intrusive MOS estimation (SIG/BAK/OVRL).

Port of microsoft/DNS-Challenge DNSMOS/dnsmos_local.py inference path.
Polynomial coefficients, 9.01 s input length, 16 kHz rate, and the
sig/bak/ovr output ordering were verified against upstream master.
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
