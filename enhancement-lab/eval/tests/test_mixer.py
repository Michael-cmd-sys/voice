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
