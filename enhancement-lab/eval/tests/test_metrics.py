import numpy as np
from enhancelab import metrics
from tests.conftest import SR


def test_align_recovers_known_shift(speech):
    shifted = np.concatenate([np.zeros(960, dtype=np.float32), speech])[: len(speech)]
    ref, deg = metrics.align(speech, shifted, max_shift=4800)
    # after alignment, correlation should be near-perfect
    c = np.corrcoef(ref, deg)[0, 1]
    assert c > 0.99


def test_si_sdr_perfect_reconstruction_is_high(speech):
    assert metrics.si_sdr(speech, speech * 0.5) > 50  # scale-invariant


def test_si_sdr_orders_degradation(speech, noise):
    slightly = speech + 0.01 * noise[: len(speech)]
    badly = speech + 1.0 * noise[: len(speech)]
    assert metrics.si_sdr(speech, slightly) > metrics.si_sdr(speech, badly)


def test_pesq_clean_beats_noisy(speech, noise):
    noisy = speech + noise
    clean_score = metrics.compute_pesq(speech, speech, SR)
    noisy_score = metrics.compute_pesq(speech, noisy, SR)
    assert clean_score > noisy_score
    assert 1.0 <= noisy_score <= clean_score <= 4.645  # PESQ-wb max is ~4.644


def test_stoi_clean_beats_noisy(speech, noise):
    noisy = speech + noise
    assert metrics.compute_stoi(speech, speech, SR) > metrics.compute_stoi(speech, noisy, SR)


def test_seg_snr_orders_degradation(speech, noise):
    slightly = speech + 0.01 * noise
    badly = speech + noise
    assert metrics.seg_snr(speech, slightly, SR) > metrics.seg_snr(speech, badly, SR)
