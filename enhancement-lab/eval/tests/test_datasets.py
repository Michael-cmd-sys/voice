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
