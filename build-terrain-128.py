"""Extract regional elevations using byte ranges of the NASA PGDA 128 ppd GeoTIFF.
Run python build-terrain-128.py CACHE_DIR with Pillow, NumPy and curl.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
import base64
import hashlib
import json
import sys
import zlib
import numpy as np
from PIL import Image

url = 'https://pgda.gsfc.nasa.gov/data/LOLA_PA/LDEM128_PA_pixel_202405.tif'
cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True)

def fetch(bounds):
    first, end = bounds
    path = cache / f'pa128-{first}-{end}.bin'
    if not path.exists() or path.stat().st_size != end-first:
        subprocess.run(['curl', '-fsSL', '--retry', '3', '--max-filesize', str(end-first),
                        '-r', f'{first}-{end-1}', url, '-o', str(path)], check=True)
    assert path.stat().st_size == end-first
    return path

header = fetch((0, 250000))
Image.MAX_IMAGE_PIXELS = 1100000000
im = Image.open(header)
assert im.size == (46080, 23040) and im.mode == 'F'
tags = im.tag_v2
assert tags[33922][3:5] == (0, 90) and tags[33550][0] == 1/128
assert tags[317] == 3 and tags[259] == 8 and tags[322] == tags[323] == 256
start, length = tags[324], tags[325]
radius, size, step = 1737.4, 289, .25
sites = json.loads(Path('dist/afs-terrain-data.js').read_text().split('const AFSDem=')[1].split(';')[0])['regions']
axis = (np.arange(size) - size//2) * step
x, y = np.meshgrid(axis, -axis)
a = np.hypot(x, y) / radius
k = np.sinc(a / np.pi) / radius

def coordinates(site):
    c, s = np.cos(np.radians(site['lat'])), np.sin(np.radians(site['lat']))
    phi = np.arcsin(np.cos(a)*s + y*k*c)
    lam = np.arctan2(x*k, c*np.cos(a) - y*k*s)
    u = (site['lon'] + np.degrees(lam))*128 - 0.5
    v = (90 - np.degrees(phi))*128 - 0.5
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    for dx in (0, 1):
        for dy in (0, 1):
            rows = np.clip(j+dy, 0, im.height-1)
            cols = (i+dx) % im.width
            yield (rows//256)*180+cols//256, rows%256, cols%256, (1-abs(u-i-dx))*(1-abs(v-j-dy))

tiles = sorted({int(t) for site in sites for arr, *_ in coordinates(site) for t in np.unique(arr)})
groups = []
for t in tiles:
    if not groups or t != groups[-1][-1]+1 or start[t] != start[t-1]+length[t-1] or len(groups[-1]) >= 24:
        groups.append([])
    groups[-1].append(t)
bounds = [(start[g[0]], start[g[-1]]+length[g[-1]]) for g in groups]
print(len(tiles), 'tiles,', len(groups), 'requests,', sum(b-a for a,b in bounds), 'bytes', flush=True)
digest = hashlib.sha256(header.read_bytes())
index = np.full(len(start), -1)
values = np.empty((len(tiles), 256, 256), dtype=np.float32)
with ThreadPoolExecutor(4) as pool:
    for group, path in zip(groups, pool.map(fetch, bounds)):
        data = path.read_bytes()
        for t in group:
            offset = start[t]-start[group[0]]
            piece = data[offset:offset+length[t]]
            digest.update(piece)
            # TIFF floating-point predictor, most significant byte plane first.
            b = np.frombuffer(zlib.decompress(piece), dtype=np.uint8).reshape(256,1024)
            floats = b.cumsum(axis=1, dtype=np.uint8).reshape(256,4,256).transpose(0,2,1).copy().view('>f4')
            index[t] = tiles.index(t)
            values[index[t]] = floats[:,:,0]
for site in sites:
    z = sum(values[index[arr], rows, cols]*weight for arr, rows, cols, weight in coordinates(site))
    assert np.isfinite(z).all() and abs(z).max() < 12000 and np.ptp(z) > 100
    m = np.rint(z).astype('<i2')
    delta = np.diff(m.ravel(), prepend=np.int16(0)).astype('<i2')
    print(site['name'], m.min(), m[size//2, size//2], m.max())
    site['delta'] = base64.b64encode(delta).decode()
data = dict(source=url, sha256=digest.hexdigest(), radius=radius, size=size, step=step, regions=sites)
Path('dist/afs-dem128.js').write_text(
    '// NASA GSFC PGDA 95. Digest covers first 250000 bytes and compressed tiles in index order.\nconst AFSDem128=' +
    json.dumps(data, separators=(',', ':')) +
    ";\nif(typeof module==='object')module.exports=AFSDem128;\n", encoding='utf-8')
