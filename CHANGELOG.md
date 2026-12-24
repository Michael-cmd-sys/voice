# Changelog

All notable changes to the **Voice** project will be documented in this file.

## [1.0.0] - 2026-06-16

### Added
- **Mathematics Documentation**: Created `MATHEMATICS.md` detailing the formal Signal Recovery problem, Short-Time Fourier Transform (STFT), and Dynamic Filter Kernel math.
- **Full Dataset Benchmark**: Implemented and executed a comprehensive 824-clip benchmark using the VoiceBank-DEMAND dataset to establish perceptual baselines.
- **Performance Progress Bar**: Added `tqdm` integration to the benchmark script for real-time progress tracking and ETA feedback.
- **Manual Download Script**: Created `download_data.sh` to handle large dataset acquisition (~350MB) reliably with progress feedback.
- **Engineering Standards**: Integrated `standard-version` and adopted the Conventional Commits specification for professional project lifecycle management.
- **Project Scaffold**: Added `CONTRIBUTING.md` to document the dual-pillar research and development workflow.

### Fixed
- **Benchmark Stability**: Resolved issues with dataset extraction and marker file creation that caused interrupted runs.
- **Memory Efficiency**: Implemented cleanup of monolithic zip files after extraction to optimize disk usage during benchmarks.

### Changed
- **Project Structure**: Reorganized documentation to reflect the dual-pillar approach (Research Lab + Mobile Application).
- **README Overhaul**: Completely rewrote root and lab READMEs to meet professional academic and engineering standards.

## [2026-06-11] - Initial Research Setup

### Added
- **Enhancement Lab**: Initial implementation of the DFN (DeepFilterNet 3) processing chain in Rust.
- **Evaluation Harness**: Initial Python scripts for PESQ and SI-SDR calculation.
- **RNNoise Baseline**: Integrated `rnnoise` for comparative analysis.
- **Mobile Scaffold**: Initial Expo/React Native project structure.

---
*Initial Release: Establishing the scientific foundation and engineering rigors.*
