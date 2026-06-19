"""Aggregate results.csv into a human-readable report: markdown tables + plots."""
from pathlib import Path

import matplotlib

matplotlib.use("Agg")  # headless
import matplotlib.pyplot as plt
import pandas as pd

METRICS = ["pesq", "estoi", "si_sdr", "seg_snr", "dnsmos_ovrl", "wer", "rtf"]


def summarize(df: pd.DataFrame) -> pd.DataFrame:
    """Mean/std of every metric, grouped by (condition, chain)."""
    ok = df[df["error"].isna()]
    present = [m for m in METRICS if m in ok.columns]
    return ok.groupby(["condition", "chain"])[present].agg(["mean", "std"])


def render(df: pd.DataFrame, out_dir: Path) -> Path:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    summary = summarize(df)

    lines = ["# Enhancement Lab Report", "", "## Summary (mean ± std per condition × chain)", ""]
    flat = summary.copy()
    flat.columns = [f"{m}_{s}" for m, s in flat.columns]
    lines.append(flat.round(3).to_markdown())

    failures = df[df["error"].notna()]
    lines += ["", f"## Failures ({len(failures)})", ""]
    if len(failures):
        lines.append(failures[["clip", "condition", "chain", "error"]].to_markdown(index=False))
    else:
        lines.append("none")

    report_path = out_dir / "report.md"
    report_path.write_text("\n".join(lines) + "\n")

    ok = df[df["error"].isna()]
    for metric in ("pesq", "dnsmos_ovrl", "wer"):
        if metric not in ok.columns or ok[metric].isna().all():
            continue
        pivot = ok.pivot_table(index="condition", columns="chain", values=metric, aggfunc="mean")
        ax = pivot.plot.bar(rot=30, figsize=(8, 4), title=metric)
        ax.figure.tight_layout()
        ax.figure.savefig(out_dir / f"{metric}_by_condition.png", dpi=120)
        plt.close(ax.figure)

    return report_path
