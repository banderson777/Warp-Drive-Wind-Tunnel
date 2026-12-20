"""Rebuild the offline GWOSC excerpts from checksum-pinned public HDF5 releases."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve

import h5py
import numpy as np

FS = 4096
ROOT = Path(__file__).resolve().parents[1]
RUNS = [
    ("GW150914", 1126259446, .40, "https://gwosc.org/GW150914data/",
     "LOSC_4_V2-1126259446-32", {"H1": "50441a42c13fc1f14e5c4ea5527f1515",
                                 "L1": "361ae6a040a9fef7897b1e0124d5b0a1"}),
    ("GW170814", 1186741845, .53, "https://dcc.ligo.org/public/0146/P1700341/001/",
     "LOSC_CLN_4_V1-1186741845-32", {"H1": "94052ff4d801185f45bf46111cb5b931",
                                     "L1": "fdfcaf9efbdcfd9a45132ff83f93c503",
                                     "V1": "c467d7a07dea4785dba7a1e031691063"}),
    ("O3GK", 1270288384, 0, "https://gwosc.org/archive/data/O3GK_4KHZ_R1/1269825536/",
     "GWOSC_O3GK_4KHZ_R1-1270288384-4096", {"K1": "245e8fe41fd28c087aa16bc6014eb782"})
]


def read(path, checksum, detector, start, offset):
    # MD5 here is the archive's published file identity check.
    with path.open("rb") as raw:
        if hashlib.file_digest(raw, "md5").hexdigest() != checksum:
            raise ValueError(f"Archive checksum mismatch for {path.name}")
    with h5py.File(path) as f:
        strain = f["strain/Strain"]
        if (f["meta/Detector"][()].decode() != detector or f["meta/GPSstart"][()] != start
                or strain.attrs["Xspacing"] != 1 / FS):
            raise ValueError("Detector, epoch or rate mismatch")
        q = f["quality/simple"]
        if q["DQShortnames"][0] != b"DATA" or not np.all(q["DQmask"][offset:offset+32] & 1):
            raise ValueError("Gap in DATA flag")
        x = strain[offset*FS:(offset+32)*FS]
        if x.size != 32*FS or not np.isfinite(x).all():
            raise ValueError("Invalid samples")
        return x


def condition(x, frac):
    # Estimate relative noise amplitude outside the central four seconds.
    hann = np.hanning(2*FS)
    power = [abs(np.fft.rfft(x[i*FS:(i+2)*FS] * hann))**2
             for i in [*range(13), *range(18, 31)]]
    noise = np.sqrt(np.median(power, axis=0))
    freq = np.fft.rfftfreq(len(x), 1/FS)
    noise = np.interp(freq, np.fft.rfftfreq(2*FS, 1/FS), noise)
    # Half-cosine band edges. Suppress boundary discontinuities before the FFT.
    edge = np.minimum((freq-35)/10, (400-freq)/30)
    band = .5 - .5*np.cos(np.pi*np.clip(edge, 0, 1))
    taper = np.ones(len(x))
    taper[:FS] = taper[-1:-FS-1:-1] = np.hanning(2*FS)[:FS]
    fourier = np.fft.rfft((x-x.mean())*taper)*band
    center = 16*FS + round(frac*FS)
    result = {}
    for key, spectrum in [("strain", fourier), ("white", fourier/noise)]:
        y = np.fft.irfft(spectrum)
        if key == "white":
            y /= np.std(np.r_[y[2*FS:14*FS], y[18*FS:30*FS]])
        # Extra 125 ms on each side for lag scans and full STFT windows.
        clip = y[center-3584:center+1536:4].astype("<f4")
        if not np.isfinite(clip).all():
            raise ValueError("Invalid conditioned trace")
        result[key] = base64.b64encode(clip.tobytes()).decode()
    return result


def build(folder):
    sets = {}
    for event, start, frac, base, suffix, detectors in RUNS:
        for detector, checksum in detectors.items():
            name = f"{detector[0]}-{detector}_{suffix}.hdf5"
            path = folder / name
            if not path.exists():
                urlretrieve(base + name, path)
            offset = 512 if detector == "K1" else 0
            x = read(path, checksum, detector, start, offset)
            ident = event + "-" + detector
            sets[ident] = dict(event=event, detector=detector, url=base+name,
                               md5=checksum, start=start+offset, center=16*FS+round(frac*FS),
                               **condition(x, frac))
            print(ident, "verified")
    payload = json.dumps(sets, separators=(",", ":"))
    return ("// GWOSC (LIGO, Virgo, KAGRA), CC BY 4.0. Filtered excerpts by research/build-strain.py.\n"
            "const StrainData=" + payload + ";\nif(typeof module==='object')module.exports=StrainData;\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--cache", type=Path, help="Existing directory for original HDF5 files")
    args = parser.parse_args()
    with TemporaryDirectory() as temp:
        script = build(args.cache or Path(temp))
    target = ROOT / "dist/strain-data.js"
    if args.check:
        if target.read_text(encoding="utf8") != script:
            raise SystemExit("Generated traces differ")
        print("All samples match.")
    else:
        target.write_text(script, encoding="utf8", newline="\n")
