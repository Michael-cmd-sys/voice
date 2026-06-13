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
