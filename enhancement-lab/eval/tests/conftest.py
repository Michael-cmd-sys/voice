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
