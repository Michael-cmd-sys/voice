"""Fetch the DNSMOS P.835 ONNX model from microsoft/DNS-Challenge into models/."""
import urllib.request
from pathlib import Path

URL = "https://github.com/microsoft/DNS-Challenge/raw/master/DNSMOS/DNSMOS/sig_bak_ovr.onnx"
DEST = Path(__file__).resolve().parents[2] / "models" / "sig_bak_ovr.onnx"

if __name__ == "__main__":
    DEST.parent.mkdir(parents=True, exist_ok=True)
    if DEST.exists():
        print(f"already present: {DEST}")
    else:
        print(f"downloading {URL} ...")
        urllib.request.urlretrieve(URL, DEST)
        print(f"saved to {DEST} ({DEST.stat().st_size // 1024} kB)")
