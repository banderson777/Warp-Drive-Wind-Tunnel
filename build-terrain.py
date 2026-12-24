"""Build regional MOON_PA_DE421 heights from NASA GSFC PGDA product 95.
Usage: python build-terrain.py LDEM64_PA_pixel_202405.tif (Pillow, NumPy).
"""
import base64
import hashlib
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image

SOURCE = 'https://pgda.gsfc.nasa.gov/data/LOLA_PA/LDEM64_PA_pixel_202405.tif'
SITES = [
    ('Shackleton', -89.90, 0), ('Tranquillitatis', 0.7, 23.5),
    ('Von Kármán', -45.46, 177.59), ('Copernicus', 9.6, -18.3),
    ('Hadley–Apennine', 26.1, 3.6), ('Peary', 88.6, 33),
    ('Tycho', -43.3, -11.4), ('Marius Hills', 14.5, -56.5)
]
radius, size, step = 1737.4, 145, 0.5
source = Path(sys.argv[1])
with source.open('rb') as f:
    digest = hashlib.file_digest(f, 'sha256').hexdigest()
Image.MAX_IMAGE_PIXELS = 270000000
im = Image.open(source)
assert im.size == (23040, 11520) and im.mode == 'F'
assert im.tag_v2[33922][3:5] == (0, 90) and im.tag_v2[33550][0] == 1/64
# Inverse azimuthal equidistant projection. Row zero is north.
axis = (np.arange(size) - size//2) * step
x, y = np.meshgrid(axis, -axis)
a = np.hypot(x, y) / radius
k = np.sinc(a / np.pi) / radius
# GeoTIFF pixels are metres. The embedded source netCDF range is in km.
assert np.allclose(im.getextrema(), (-9124.759, 10765.543), atol=.01)
regions = []
for name, lat, lon in SITES:
    c, s = np.cos(np.radians(lat)), np.sin(np.radians(lat))
    phi = np.arcsin(np.cos(a)*s + y*k*c)
    lam = np.arctan2(x*k, c*np.cos(a) - y*k*s)
    u = (lon + np.degrees(lam))*64 - 0.5
    v = (90 - np.degrees(phi))*64 - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    z = np.zeros_like(a)
    pixels = im.load()
    for dx in (0, 1):
        for dy in (0, 1):
            rows = np.clip(j+dy, 0, im.height-1)
            cols = (i+dx) % im.width
            h = np.array([pixels[int(col), int(row)] for col, row in zip(cols.flat, rows.flat)])
            z += h.reshape(z.shape)*(1-abs(u-i-dx))*(1-abs(v-j-dy))
    assert np.isfinite(z).all() and abs(z).max() < 11000
    m = np.rint(z).astype('<i2')
    delta = np.diff(m.ravel(), prepend=np.int16(0)).astype('<i2')
    print(name, m.min(), m[size//2, size//2], m.max())
    regions.append(dict(name=name, lat=lat, lon=lon, delta=base64.b64encode(delta).decode()))
data = dict(source=SOURCE, sha256=digest, radius=radius, size=size, step=step, regions=regions)
Path('dist/afs-terrain-data.js').write_text(
    '// NASA GSFC PGDA 95. Generated with build-terrain.py.\nconst AFSDem=' +
    json.dumps(data, separators=(',', ':')) +
    ";\nif(typeof module==='object')module.exports=AFSDem;\n", encoding='utf-8')
