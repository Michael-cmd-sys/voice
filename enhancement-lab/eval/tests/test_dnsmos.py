from pathlib import Path

import numpy as np
import pytest
from tests.conftest import SR, synth_speech, synth_noise

MODEL = Path(__file__).resolve().parents[2] / "models" / "sig_bak_ovr.onnx"

pytestmark = pytest.mark.skipif(not MODEL.exists(), reason="DNSMOS model not downloaded")


def test_scores_are_in_mos_range():
    from enhancelab.dnsmos import DNSMOS

    scorer = DNSMOS(MODEL)
    res = scorer.score(synth_speech(secs=4.0), SR)
    for key in ("sig", "bak", "ovrl"):
        assert 0.5 <= res[key] <= 5.0, f"{key}={res[key]}"


def test_noisy_audio_scores_worse_background():
    from enhancelab.dnsmos import DNSMOS

    scorer = DNSMOS(MODEL)
    clean = synth_speech(secs=4.0)
    noisy = clean + 3.0 * synth_noise(secs=4.0)
    assert scorer.score(noisy, SR)["bak"] < scorer.score(clean, SR)["bak"]
