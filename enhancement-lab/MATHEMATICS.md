# Computational Speech Enhancement: Mathematical Foundations

This document outlines the mathematical framework and computational methods used in the **Enhancement Lab** project. This project focuses on the recovery of clean speech signals from noisy observations using a combination of traditional Digital Signal Processing (DSP) and modern Deep Learning (Dynamic Filtering).

## 1. Problem Formulation

The fundamental problem of speech enhancement is modeled as an additive noise process in the time domain:

$$y[n] = x[n] + v[n]$$

Where:
*   $y[n]$ is the observed noisy signal.
*   $x[n]$ is the latent clean speech signal.
*   $v[n]$ is the additive noise (uncorrelated with $x$).

The objective is to find an estimator $\hat{x}[n]$ that minimizes a specific distance metric (e.g., Mean Squared Error) to the ground truth $x[n]$.

## 2. Short-Time Fourier Transform (STFT)

Since speech is non-stationary, we apply the STFT to move from the time domain to a time-frequency representation. This allows us to exploit the sparse structure of speech in the frequency domain.

The STFT is defined as:
$$Y(t, f) = \sum_{n=-\infty}^{\infty} y[n] w[n - tH] e^{-j2\pi fn/N}$$

Where $w[n]$ is a window function (e.g., Hann or Hamming) and $H$ is the hop size. The result is a complex-valued spectrogram $Y(t, f) = |Y(t, f)| e^{j\angle Y(t, f)}$.

## 3. Dynamic Filter Networks (DFN)

Traditional methods use a multiplicative mask $M(t, f) \in [0, 1]$ such that:
$$\hat{X}(t, f) = M(t, f) \cdot Y(t, f)$$

The **Dynamic Filter Network (DFN)** extends this by predicting a local, time-varying convolutional kernel rather than a scalar mask. This allows for more sophisticated recovery of phase and frequency correlations.

### The Kernel Operation
For each time-frequency bin $(t, f)$, the network predicts a kernel $K_{t,f}$ of size $h \times w$. The estimated clean spectrum is calculated as:

$$\hat{X}(t, f) = \sum_{i=-\lfloor h/2 \rfloor}^{\lfloor h/2 \rfloor} \sum_{j=-\lfloor w/2 \rfloor}^{\lfloor w/2 \rfloor} K_{t,f}(i, j) \cdot Y(t-i, f-j)$$

This can be viewed as a **spatially-varying convolution** in the spectrogram domain.

## 4. Evaluation Metrics

To rigorously assess performance, we utilize metrics that model human perception and signal purity:

### Perceptual Evaluation of Speech Quality (PESQ)
PESQ ($P.862$) is an objective method for end-to-end speech quality assessment. It uses a psychoacoustic model to calculate a Difference (Disturbance) Mean Opinion Score (MOS).

### Short-Time Objective Intelligibility (STOI)
STOI ($d$) measures the correlation between the temporal envelopes of the clean and degraded speech in short-time segments across multiple frequency bands.
$$d = \frac{1}{JK} \sum_{j,k} \rho_{j,k}$$
Where $\rho_{j,k}$ is the correlation coefficient for the $j$-th band and $k$-th time frame.

### Scale-Invariant Signal-to-Distortion Ratio (SI-SDR)
SI-SDR is used to measure signal purity without being sensitive to global gain offsets:
$$\text{SI-SDR} = 10 \log_{10} \left( \frac{\| \alpha x \|^2}{\| \alpha x - \hat{x} \|^2} \right), \quad \alpha = \frac{\hat{x}^T x}{\| x \|^2}$$

## 5. Further Reading & Resources

*   **Philipos C. Loizou**, *Speech Enhancement: Theory and Practice*, CRC Press.
*   **Wang & Chen**, *Supervised Speech Separation Based on Deep Learning: An Overview*, IEEE/ACM TASLP.
*   **Microsoft DNS Challenge**, [P.835 Objective Metric for Speech Quality](https://github.com/microsoft/DNS-Challenge).
