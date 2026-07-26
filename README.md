# Voice: AI-Powered Speech Enhancement for Mobile & Desktop

**Voice** is a cross-platform application designed to deliver studio-quality audio in real-time, even in high-noise environments. It bridges the gap between sophisticated mathematical signal recovery and consumer-grade mobile/desktop experiences.

---

## 🌟 Project Vision
The goal of this project is to provide an open-source, high-performance alternative to proprietary noise-cancellation software. By utilizing **Dynamic Filtering Networks (DFN)** and high-performance **Rust** signal processing, **Voice** enables crystal-clear communication for podcasters, journalists, and remote workers on any device.

---

## 🏗 Project Structure

The repository is organized into two primary pillars:

### 1. [The Research Lab (`/enhancement-lab`)](./enhancement-lab/)
This is the scientific core of the project. It handles the "Applied Math" side of the problem:
*   **Mathematical Foundations**: Formal derivations of STFT and DFN Kernels ([Read the Math](./enhancement-lab/MATHEMATICS.md)).
*   **Benchmark Suite**: Rigorous evaluation against industry baselines (RNNoise) using the VoiceBank-DEMAND dataset.
*   **Performance Metrics**: Tracking PESQ, ESTOI, SI-SDR, and RTF to ensure academic-grade results.

### 2. [The Application (`/src`)](./src/)
The consumer-facing product built on top of the Research Lab:
*   **Mobile (Expo/React Native)**: A high-fidelity mobile app for recording and enhancing voice on the go.
*   **Desktop (Planned)**: Bringing the same high-performance Rust core to MacOS, Windows, and Linux.

---

## 📈 Current Status: Research Validated
We have successfully validated our DFN-based approach. Key findings from our latest **824-clip benchmark** show that our engine:
*   **Retains Speech Intelligibility** (ESTOI: 0.799) better than industry-standard RNNoise.
*   **Operates at 4x Real-Time** speeds, making it viable for live mobile processing.
*   **Improves Perceptual Quality** (PESQ: 2.074) across diverse noise environments.

---

## 🚀 Development

### Enhancement Lab (Research)
```bash
./download_data.sh
cd enhancement-lab/eval
uv run python scripts/run_voicebank_benchmark.py
```

### Mobile App (React Native)
```bash
npm install
npx expo start
```

---

## 📝 Changelog
See [CHANGELOG.md](./CHANGELOG.md) for a detailed history of research breakthroughs and feature implementations.
