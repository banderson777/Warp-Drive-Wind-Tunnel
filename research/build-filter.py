"""Rebuild two-second Fourier excerpts and the SXS:BBH:0305 reference."""
import argparse
import base64
import hashlib
import json
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve

import numpy as np

strain = runpy.run_path(str(Path(__file__).with_name("build-strain.py")))
FS = strain["FS"]
NR = "https://gwosc.org/s/events/GW150914/GW150914_4_NR_waveform.txt"
SHA = "ed49c3e83f90e70ac85386f183031b7de3d3d6aa78e75a7d284e5a53a5cc0b76"
BAND = slice(70, 801)  # 35 through 400 Hz


def encode(data):
    if not np.isfinite(data).all():
        raise ValueError("Invalid spectral payload")
    return base64.b64encode(data.astype("<f4").tobytes()).decode()


def spectral_data(x, frac):
    n = 2 * FS
    hann = np.hanning(n)
    # Exclude [6,10) and [14,18) around the two test windows.
    starts = [*range(5), *range(10, 13), *range(18, 31)]
    power = [abs(np.fft.rfft(hann*x[i*FS:i*FS+n])[BAND])**2 for i in starts]
    # Finite-sample expectation of the median for independent exponential variates.
    correction = sum(1/i for i in range(11, 22))
    psd = 2*np.median(power, axis=0)/(FS*(hann @ hann)*correction)
    if not (psd > 0).all():
        raise ValueError("Non-positive noise power")
    taper = np.ones(n)
    u = np.arange(FS//4) / (FS//4)
    taper[:len(u)] = taper[-1:-len(u)-1:-1] = u**4*(35-84*u+70*u**2-20*u**3)

    def spectrum(center):
        clip = x[center-FS:center+FS]
        # Center is sample zero of the periodic DFT. Store physical Fourier units.
        z = np.fft.rfft(np.fft.ifftshift((clip-clip.mean())*taper))[BAND]/FS
        return encode(np.column_stack([z.real, z.imag]))

    center = 16*FS+round(frac*FS)
    return dict(asd=encode(np.sqrt(psd)), reference=spectrum(center),
                noise=spectrum(center-8*FS))


def build(folder):
    path = folder / NR.split("/")[-1]
    if not path.exists():
        urlretrieve(NR, path)
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError("Unexpected SXS reference file")
    t, h = np.loadtxt(path).T
    if not np.allclose(np.diff(t), 1/FS, rtol=1e-10, atol=1e-14):
        raise ValueError("Unexpected SXS sample rate")
    payload = dict(nr=dict(url=NR, sha256=SHA, start=float(t[0]), h=encode(h)), sets={})
    for event, start, frac, base, suffix, detectors in strain["RUNS"]:
        for detector, checksum in detectors.items():
            name = f"{detector[0]}-{detector}_{suffix}.hdf5"
            path = folder / name
            if not path.exists():
                urlretrieve(base + name, path)
            x = strain["read"](path, checksum, detector, start, 512 if detector == "K1" else 0)
            key = event + "-" + detector
            payload["sets"][key] = spectral_data(x, frac)
            print(key, "verified")
    return ("// GWOSC, LIGO, Virgo, KAGRA and SXS:BBH:0305 via GWOSC, CC BY 4.0. See research/build-filter.py.\n"
            "const FilterData=" + json.dumps(payload, separators=(",", ":")) +
            ";\nif(typeof module==='object')module.exports=FilterData;\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as temp:
        script = build(args.cache or Path(temp))
    target = strain["ROOT"] / "dist/filter-data.js"
    if args.check:
        if target.read_text(encoding="utf8") != script:
            raise SystemExit("Filter payload differs")
        print("All excerpts, ASDs and SXS samples match.")
    else:
        target.write_text(script, encoding="utf8", newline="\n")
