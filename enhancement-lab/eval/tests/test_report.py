import numpy as np
import pandas as pd

from enhancelab import report


def fake_results() -> pd.DataFrame:
    rows = []
    for cond in ("snr0_dry", "snr5_dry"):
        for chain, pesq in (("noisy", 1.5), ("dfn+norm", 2.5)):
            for clip in ("a", "b"):
                rows.append(
                    {
                        "clip": clip,
                        "condition": cond,
                        "chain": chain,
                        "error": None,
                        "pesq": pesq + np.random.default_rng(0).normal(0, 0.01),
                        "estoi": 0.8,
                        "si_sdr": 10.0,
                        "seg_snr": 5.0,
                        "dnsmos_sig": 3.0,
                        "dnsmos_bak": 3.5,
                        "dnsmos_ovrl": 3.2,
                        "wer": 0.1,
                        "rtf": 0.3,
                    }
                )
    return pd.DataFrame(rows)


def test_summary_aggregates_mean_per_condition_chain():
    summary = report.summarize(fake_results())
    assert ("snr0_dry", "dfn+norm") in summary.index
    assert summary.loc[("snr0_dry", "dfn+norm"), ("pesq", "mean")] > summary.loc[
        ("snr0_dry", "noisy"), ("pesq", "mean")
    ]


def test_render_writes_markdown_and_plots(tmp_path):
    df = fake_results()
    report.render(df, tmp_path)
    md = (tmp_path / "report.md").read_text()
    assert "dfn+norm" in md and "pesq" in md
    assert (tmp_path / "pesq_by_condition.png").exists()


def test_error_rows_are_reported_separately(tmp_path):
    df = fake_results()
    df.loc[0, "error"] = "boom"
    df.loc[0, "pesq"] = np.nan
    report.render(df, tmp_path)
    md = (tmp_path / "report.md").read_text()
    assert "boom" in md
