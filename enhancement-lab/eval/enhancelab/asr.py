"""Whisper transcription (faster-whisper) and WER computation (jiwer)."""
from pathlib import Path

import jiwer

_NORMALIZE = jiwer.Compose(
    [
        jiwer.ToLowerCase(),
        jiwer.RemovePunctuation(),
        jiwer.RemoveMultipleSpaces(),
        jiwer.Strip(),
        jiwer.ReduceToListOfListOfWords(),
    ]
)


def wer(reference: str, hypothesis: str) -> float:
    """Word error rate with standard text normalization. Empty hypothesis vs non-empty ref = 1.0."""
    if not reference.strip():
        raise ValueError("reference transcript is empty")
    if not hypothesis.strip():
        return 1.0
    return float(
        jiwer.wer(
            reference,
            hypothesis,
            reference_transform=_NORMALIZE,
            hypothesis_transform=_NORMALIZE,
        )
    )


_model_cache: dict = {}


def transcribe(wav_path: Path, model_size: str = "small") -> str:
    """Transcribe a WAV with faster-whisper (CPU int8). Model is cached per size.
    Requires the [asr] extra: pip install -e '.[asr]'"""
    from faster_whisper import WhisperModel

    if model_size not in _model_cache:
        _model_cache[model_size] = WhisperModel(model_size, device="cpu", compute_type="int8")
    segments, _info = _model_cache[model_size].transcribe(str(wav_path), language="en")
    return " ".join(seg.text.strip() for seg in segments).strip()
