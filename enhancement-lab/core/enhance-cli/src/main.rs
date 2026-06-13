use anyhow::Result;
use clap::Parser;
use enhance_core::pipeline::{enhance_file, PipelineConfig};
use std::path::PathBuf;

/// Speech enhancement CLI: DeepFilterNet 3 denoise + EBU R128 loudness normalization.
#[derive(Parser)]
#[command(name = "enhance", version)]
struct Args {
    /// Input WAV (any rate/bit depth; multi-channel is mixed to mono)
    input: PathBuf,
    /// Output WAV (mono, 48 kHz, 32-bit float), written atomically
    output: PathBuf,
    /// Skip the DeepFilterNet denoising stage
    #[arg(long)]
    no_dfn: bool,
    /// Skip the loudness normalization stage
    #[arg(long)]
    no_normalize: bool,
    /// Loudness target in LUFS
    #[arg(long, default_value_t = -18.0, allow_hyphen_values = true)]
    target_lufs: f64,
    /// Print a single JSON line with rtf / input_secs / gain_db / peak_rss_kb
    #[arg(long)]
    report_rtf: bool,
}

/// Peak resident set size in kB (Linux: VmHWM from /proc/self/status; None elsewhere).
fn peak_rss_kb() -> Option<u64> {
    let status = std::fs::read_to_string("/proc/self/status").ok()?;
    status
        .lines()
        .find(|l| l.starts_with("VmHWM:"))?
        .split_whitespace()
        .nth(1)?
        .parse()
        .ok()
}

fn main() {
    if let Err(e) = run() {
        eprintln!("error: {e:#}");
        std::process::exit(1);
    }
}

fn run() -> Result<()> {
    let args = Args::parse();
    let cfg = PipelineConfig {
        use_dfn: !args.no_dfn,
        normalize: !args.no_normalize,
        target_lufs: args.target_lufs,
    };
    let stats = enhance_file(&args.input, &args.output, &cfg)?;
    if args.report_rtf {
        println!(
            "{}",
            serde_json::json!({
                "rtf": stats.rtf,
                "input_secs": stats.input_secs,
                "gain_db": stats.gain_db,
                "peak_rss_kb": peak_rss_kb(),
            })
        );
    }
    Ok(())
}
