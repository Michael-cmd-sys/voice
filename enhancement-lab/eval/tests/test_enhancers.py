from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

from enhancelab import enhancers

CLI = Path(__file__).resolve().parents[2] / "core" / "target" / "release" / "enhance"
RNNOISE = Path(__file__).resolve().parents[2] / "models" / "rnnoise" / "examples" / "rnnoise_demo"


def test_noop_copies_file(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    stats = enhancers.NoOp().enhance(noisy_wav, out)
    a, _ = sf.read(noisy_wav)
    b, _ = sf.read(out)
    np.testing.assert_allclose(a, b)
    assert stats == {}


@pytest.mark.skipif(not CLI.exists(), reason="release CLI not built")
def test_cli_enhancer_runs_and_reports_stats(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    enh = enhancers.EnhanceCli(CLI, dfn=False, normalize=True)  # fast path
    stats = enh.enhance(noisy_wav, out)
    assert out.exists()
    assert "rtf" in stats and stats["rtf"] >= 0.0


@pytest.mark.skipif(not CLI.exists(), reason="release CLI not built")
def test_cli_enhancer_raises_on_failure(tmp_path):
    enh = enhancers.EnhanceCli(CLI)
    with pytest.raises(enhancers.EnhancerError):
        enh.enhance(tmp_path / "missing.wav", tmp_path / "out.wav")


@pytest.mark.skipif(not RNNOISE.exists(), reason="rnnoise not built")
def test_rnnoise_enhancer_produces_output(noisy_wav, tmp_path):
    out = tmp_path / "out.wav"
    enhancers.RNNoise(RNNOISE).enhance(noisy_wav, out)
    b, sr = sf.read(out)
    assert sr == 48000
    assert len(b) > 0
