"""Dataset acquisition and RIR synthesis.

Primary benchmark: VoiceBank-DEMAND test set (48 kHz, paired clean/noisy + transcripts)
— literature-standard for speech enhancement AND gives ground truth for WER.
"""
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import pyroomacoustics as pra

DATA = Path(__file__).resolve().parents[2] / "data"

VOICEBANK_FILES = {
    # Edinburgh DataShare, handle 10283/2791 (Valentini-Botinhao et al.)
    "clean_testset_wav.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/clean_testset_wav.zip",
    "noisy_testset_wav.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/noisy_testset_wav.zip",
    "testset_txt.zip": "https://datashare.ed.ac.uk/bitstream/handle/10283/2791/testset_txt.zip",
}


def generate_rir(
    rt60: float,
    fs: int = 48000,
    room_dim=(6.0, 5.0, 3.0),
    src=(1.0, 1.5, 1.5),
    mic=(4.5, 3.5, 1.2),
) -> np.ndarray:
    """Simulate a shoebox-room impulse response with the requested RT60 (Sabine)."""
    e_absorption, max_order = pra.inverse_sabine(rt60, room_dim)
    room = pra.ShoeBox(
        room_dim, fs=fs, materials=pra.Material(e_absorption), max_order=max_order
    )
    room.add_source(list(src))
    room.add_microphone(list(mic))
    room.compute_rir()
    return np.asarray(room.rir[0][0], dtype=np.float32)


def download_voicebank_demand(dest: Path | None = None) -> Path:
    """Download + extract the VoiceBank-DEMAND test set (~200 MB). Idempotent."""
    dest = dest or DATA / "voicebank_demand"
    dest.mkdir(parents=True, exist_ok=True)
    for fname, url in VOICEBANK_FILES.items():
        zpath = dest / fname
        marker = dest / (fname + ".extracted")
        if marker.exists():
            continue
        if not zpath.exists():
            print(f"downloading {fname} ...")
            urllib.request.urlretrieve(url, zpath)
        print(f"extracting {fname} ...")
        with zipfile.ZipFile(zpath) as z:
            z.extractall(dest)
        marker.touch()
        zpath.unlink()  # reclaim disk
    return dest


def save_rir_bank(out_dir: Path | None = None) -> dict[str, Path]:
    """Generate the experiment's RIRs (RT60 0.3 s and 0.7 s) and save as .npy files."""
    out_dir = out_dir or DATA / "rirs"
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = {}
    for rt60 in (0.3, 0.7):
        p = out_dir / f"rir_rt60_{rt60}.npy"
        if not p.exists():
            np.save(p, generate_rir(rt60))
        paths[f"rt60_{rt60}"] = p
    return paths
