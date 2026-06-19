import numpy as np
import pandas as pd
import soundfile as sf

from enhancelab import runner
from enhancelab.enhancers import NoOp
from tests.conftest import SR, synth_noise, synth_speech


def make_clips(tmp_path, n=2):
    clips = []
    for i in range(n):
        p = tmp_path / f"clean_{i}.wav"
        sf.write(p, synth_speech(secs=2.0), SR)
        clips.append(runner.Clip(clean_wav=p, transcript="the quick brown fox"))
    return clips


def test_run_matrix_produces_complete_results(tmp_path):
    clips = make_clips(tmp_path)
    conditions = [
        runner.Condition(name="snr5_dry", snr_db=5.0, rir=None, atten_db=0.0),
        runner.Condition(name="snr0_dry", snr_db=0.0, rir=None, atten_db=0.0),
    ]
    noise = synth_noise(secs=2.0)
    df = runner.run_matrix(
        clips, conditions, [NoOp()], noise, out_dir=tmp_path / "runs", compute_asr=False
    )
    assert isinstance(df, pd.DataFrame)
    assert len(df) == 2 * 2 * 1  # clips × conditions × enhancers
    for col in ("clip", "condition", "chain", "pesq", "estoi", "si_sdr", "seg_snr"):
        assert col in df.columns
    assert df["pesq"].notna().all()


def test_failed_clip_is_recorded_not_dropped(tmp_path):
    class Exploder:
        name = "exploder"

        def enhance(self, i, o):
            raise RuntimeError("boom")

    clips = make_clips(tmp_path, n=1)
    conditions = [runner.Condition(name="snr5_dry", snr_db=5.0, rir=None, atten_db=0.0)]
    df = runner.run_matrix(
        clips,
        conditions,
        [Exploder()],
        synth_noise(secs=2.0),
        out_dir=tmp_path / "runs",
        compute_asr=False,
    )
    assert len(df) == 1
    assert df.iloc[0]["error"] == "boom"
    assert np.isnan(df.iloc[0]["pesq"])
