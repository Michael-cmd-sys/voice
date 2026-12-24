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
    total = min(len(ref), len(deg))
    for i in range(0, total - n + 1, n):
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
