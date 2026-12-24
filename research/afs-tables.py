"""Rebuild afs-tables.js from NASA LSIS Volume A v1 (29 January 2025).
Usage: python research/afs-tables.py path/to/volume-a.pdf (requires pypdf).
Reads the numerical annexes as data only.
"""
from pathlib import Path
from pypdf import PdfReader
import json, sys, re

pdf = PdfReader(sys.argv[1])
def extract(prefix):
    key, = [key for key in pdf.attachments if key.startswith(prefix)]
    return pdf.attachments[key][0].decode('ascii')

tables = {}
for k, start, n, z in [('sb2',0,1200,240), ('sb3',5,870,176)]:
    arr = {}
    for j, name in enumerate(['a','b','inverse','c','d']):
        limit = 2*z if j < 3 else n-z
        rows = [[] for _ in range(limit)]
        for line in extract('003'+chr(97+start+j)).splitlines():
            i, col = map(int,line.split(','))
            if i < limit:
                rows[i].append(col)
        arr[name] = rows
    tables[k] = arr
for name, prefix, length in [('data','006',512),('pilot','007',2558),('tertiary','008',375)]:
    codes = re.findall('[0-9A-Fa-f]{'+str(length)+'}',extract(prefix))
    assert len(codes)==210
    tables[name] = codes[:8]
path = Path(__file__).resolve().parents[1] / "dist/afs-tables.js"
path.write_text("// NASA LSIS v1 Annexes 2 and 3. Rebuild with research/afs-tables.py.\nconst AFSTables="+json.dumps(tables,separators=(',',':'))+";\nif(typeof module==='object')module.exports=AFSTables;\n",encoding='utf8')
