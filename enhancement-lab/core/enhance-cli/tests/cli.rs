use assert_cmd::Command;
use predicates::prelude::*;
use std::f32::consts::PI;
use std::path::PathBuf;

fn fixture_wav(dir: &std::path::Path, name: &str) -> PathBuf {
    let path = dir.join(name);
    let spec = hound::WavSpec {
        channels: 1,
        sample_rate: 48000,
        bits_per_sample: 32,
        sample_format: hound::SampleFormat::Float,
    };
    let mut w = hound::WavWriter::create(&path, spec).unwrap();
    for i in 0..48000 {
        let t = i as f32 / 48000.0;
        w.write_sample(0.05 * (2.0 * PI * 220.0 * t).sin()).unwrap();
    }
    w.finalize().unwrap();
    path
}

#[test]
fn no_dfn_no_normalize_copies_audio_and_exits_zero() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args([input.to_str().unwrap(), output.to_str().unwrap(), "--no-dfn", "--no-normalize"])
        .assert()
        .success();
    assert!(output.exists());
}

#[test]
fn report_rtf_prints_json_stats() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    let assert = Command::cargo_bin("enhance")
        .unwrap()
        .args([
            input.to_str().unwrap(),
            output.to_str().unwrap(),
            "--no-dfn",
            "--report-rtf",
        ])
        .assert()
        .success();
    let stdout = String::from_utf8(assert.get_output().stdout.clone()).unwrap();
    let v: serde_json::Value = serde_json::from_str(stdout.trim()).expect("stdout must be JSON");
    assert!(v["rtf"].as_f64().unwrap() >= 0.0);
    assert!((v["input_secs"].as_f64().unwrap() - 1.0).abs() < 0.1);
}

#[test]
fn missing_input_exits_nonzero_with_stderr() {
    let dir = tempfile::tempdir().unwrap();
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args(["/definitely/missing.wav", output.to_str().unwrap()])
        .assert()
        .failure()
        .stderr(predicate::str::is_empty().not());
    assert!(!output.exists());
}

// Full-chain test: slower (loads DFN model). Run with `cargo test -- --ignored`.
#[test]
#[ignore]
fn full_chain_runs_end_to_end() {
    let dir = tempfile::tempdir().unwrap();
    let input = fixture_wav(dir.path(), "in.wav");
    let output = dir.path().join("out.wav");
    Command::cargo_bin("enhance")
        .unwrap()
        .args([input.to_str().unwrap(), output.to_str().unwrap(), "--report-rtf"])
        .assert()
        .success();
    assert!(output.exists());
}
