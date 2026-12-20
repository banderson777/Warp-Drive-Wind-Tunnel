"""Build aligned, nonoverlapping GWOSC test windows for off-source calibration."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve

import h5py
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "GW150914": (1126259462, "https://gwosc.org/GW150914data/", {
        "H1": ("H-H1_LOSC_4_V2-1126257414-4096.hdf5", "7b40e31c5092b40bb7999e36ad9a6612"),
        "L1": ("L-L1_LOSC_4_V2-1126257414-4096.hdf5", "24b9d9dc5d39795bf650d30c75613754")}),
    "GW170814": (1186741861, "https://dcc.ligo.org/public/0146/P1700341/001/", {
        "H1": ("H-H1_LOSC_CLN_4_V1-1186740069-3584.hdf5", "725b839e3356948b81256b2d2c8851c4"),
        "L1": ("L-L1_LOSC_CLN_4_V1-1186740069-3584.hdf5", "cc856a4c2747669e8fbf3280a74359cb"),
        "V1": ("V-V1_LOSC_CLN_4_V1-1186739813-4096.hdf5", "b9d90e98872a47aaa5013314928beff5")})
}
OFFSETS = [-1440, -960, -512, -128, 128, 512, 960, 1440]
FS = 4096


def build(path, url, checksum, detector, epoch, asd):
    with path.open("rb") as raw:
        if hashlib.file_digest(raw, "md5").hexdigest() != checksum:
            raise ValueError(f"GWOSC checksum mismatch for {path.name}")
    u = np.arange(FS//4) / (FS//4)
    taper = np.ones(2*FS)
    taper[:len(u)] = taper[-1:-len(u)-1:-1] = u**4*(35-84*u+70*u**2-20*u**3)
    times, spectra, masks = [], [], []
    with h5py.File(path) as f:
        start = int(f["meta/GPSstart"][()])
        x = f["strain/Strain"]
        if f["meta/Detector"][()].decode() != detector or x.attrs["Xspacing"] != 1/FS:
            raise ValueError("Detector or sample rate mismatch")
        quality, inj = f["quality/simple"], f["quality/injections"]
        if list(quality["DQShortnames"][:3]) != [b"DATA", b"CBC_CAT1", b"CBC_CAT2"]:
            raise ValueError("Unexpected DQ layout")
        if list(inj["InjShortnames"][:2]) != [b"NO_CBC_HW_INJ", b"NO_BURST_HW_INJ"]:
            raise ValueError("Unexpected hardware injection flags")
        for offset in OFFSETS:
            left = epoch + offset - 16 - start
            dq = quality["DQmask"][left:left+32]
            flags = inj["Injmask"][left:left+32]
            if left < 0 or len(dq) != 32 or len(flags) != 32 or not np.all((dq & 7) == 7) or not np.all((flags & 3) == 3):
                raise ValueError(f"Unusable interval {path.name} at offset {offset}")
            masks.append([int(np.bitwise_and.reduce(dq)), int(np.bitwise_and.reduce(flags))])
            block = x[left*FS:(left+32)*FS].astype(float).reshape(16, 2*FS)
            if not np.isfinite(block).all():
                raise ValueError("Nonfinite strain")
            for j, clip in enumerate(block):
                times.append(start+left+2*j+1)
                z = np.fft.rfft(np.fft.ifftshift((clip-clip.mean())*taper))[70:801]/FS/asd
                spectra.append(np.column_stack([z.real, z.imag]).ravel())
    a = np.array(spectra)
    scale = (np.abs(a).max(axis=1)/32767).astype("<f4")
    if not np.all(np.isfinite(scale) & (scale > 0)):
        raise ValueError("Invalid spectral scales")
    packed = np.rint(a/scale[:, None]).astype("<i2")
    rel = np.linalg.norm(packed*scale[:, None].astype(float)-a, axis=1)/np.linalg.norm(a, axis=1)
    if rel.max() > .001:
        raise ValueError("Excessive spectral quantization error")
    print(path.name, len(times), "windows, max relative error", float(rel.max()))
    return dict(url=url, md5=checksum, start=start, gps=times, masks=masks,
                scales=base64.b64encode(scale.tobytes()).decode(),
                values=base64.b64encode(packed.tobytes()).decode())


def generate(cache, check):
    folder = ROOT / "dist/noise"
    if not check:
        folder.mkdir(exist_ok=True)
    payload = (ROOT / "dist/filter-data.js").read_text(encoding="utf8").split("const FilterData=")[1].split(";")[0]
    weights = json.loads(payload)["sets"]
    for event, (epoch, base, entries) in SOURCES.items():
        for detector, (name, checksum) in entries.items():
            key = event + "-" + detector
            path = cache / name
            if not path.exists():
                urlretrieve(base + name, path)
            asd = np.frombuffer(base64.b64decode(weights[key]["asd"]), dtype="<f4").astype(float)
            data = build(path, base+name, checksum, detector, epoch, asd)
            text = ("// GWOSC LIGO/Virgo, CC BY 4.0. Whitened spectra from research/build-background.py\n"
                    "(typeof module==='object'?module:NoiseFiles)[" +
                    "(typeof module==='object'?'exports':'" + key + "')]="+
                    json.dumps(data, separators=(",", ":"))+";\n")
            target = folder / (key+".js")
            if check:
                if target.read_text(encoding="utf8") != text:
                    raise ValueError(f"Regeneration differs for {key}")
            else:
                target.write_text(text, encoding="utf8", newline="\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--cache", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as temp:
        generate(args.cache or Path(temp), args.check)
