"""Tiny end-to-end run on synthesized fixtures: proves the whole stack works
(CLI + mixer + metrics + report) in under a minute, no datasets needed."""
import sys
from pathlib import Path

import soundfile as sf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from enhancelab import datasets, report, runner
from enhancelab.enhancers import EnhanceCli, NoOp
from tests.conftest import SR, synth_noise, synth_speech

LAB = Path(__file__).resolve().parents[2]
CLI = LAB / "core" / "target" / "release" / "enhance"
OUT = LAB / "runs" / "smoke"

if __name__ == "__main__":
    assert CLI.exists(), f"build the CLI first: cd {LAB}/core && cargo build --release"
    OUT.mkdir(parents=True, exist_ok=True)

    clip_path = OUT / "clean_fixture.wav"
    sf.write(clip_path, synth_speech(secs=3.0), SR)
    clips = [runner.Clip(clean_wav=clip_path)]

    rir = datasets.generate_rir(rt60=0.3)
    conditions = [
        runner.Condition(name="snr0_dry", snr_db=0.0, rir=None, atten_db=0.0),
        runner.Condition(name="snr5_reverb", snr_db=5.0, rir=rir, atten_db=6.0),
    ]
    chains = [
        NoOp(),
        EnhanceCli(CLI, dfn=False, normalize=True),
        EnhanceCli(CLI, dfn=True, normalize=False),
        EnhanceCli(CLI, dfn=True, normalize=True),
    ]
    dnsmos_model = LAB / "models" / "sig_bak_ovr.onnx"
    df = runner.run_matrix(
        clips,
        conditions,
        chains,
        synth_noise(secs=3.0),
        OUT,
        dnsmos_model=dnsmos_model if dnsmos_model.exists() else None,
    )
    path = report.render(df, OUT)
    print(f"\nsmoke run complete → {path}")
    print(df[["condition", "chain", "pesq", "si_sdr", "rtf", "error"]].to_string(index=False))
