"""Build aligned, independently verifiable WAC + LOLA science blocks. Requires numpy and Pillow."""
from pathlib import Path
from PIL import Image
import numpy as np
import json,hashlib,sys,subprocess,zlib
root=Path(sys.argv[1])
root.mkdir(exist_ok=True,parents=True)
image='https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001/EXTRAS/BROWSE/WAC_ROI/WAC_ROI_SOUTH_SUMMER/WAC_ROI_SOUTH_SUMMER_100M.TIF'
dem='https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_80S_80MPP_ADJ.TIF'
def fetch(name,url,size,offset=0):
    p=root/name
    if not p.exists():
        subprocess.run(['curl','-fsSL','--retry','3','-r',f'{offset}-{offset+size-1}',url,'-o',str(p)],check=True)
    assert p.stat().st_size==size
    return p
Image.MAX_IMAGE_PIXELS=1000000000
hdr=Image.open(fetch('wac-head.tif',image,1000000))
assert hdr.size==(28786,28786) and hdr.tag_v2[33922][3:5]==(-1439300,1439300)
assert hdr.tag_v2[33550][0]==100 and hdr.tag_v2[259]==1 and hdr.mode=='L'
assert all(n==231791+28786*i for i,n in enumerate(hdr.tag_v2[273]))
rows=fetch('wac-rows.bin',image,6400*28786,231791+11193*28786)
wac=np.memmap(rows,mode='r',dtype='u1',shape=(6400,28786))[160:6240,11353:17433]
src=Image.open(fetch('dem80.tif',dem,189158392))
assert src.size==(7600,7600) and src.tag_v2[33922][3:5]==(-304000,304000)
assert src.tag_v2[33550][0]==80 and src.tag_v2[34736][5]==hdr.tag_v2[34736][5]==1737400
h=np.asarray(src)
assert np.isfinite(h).all() and abs(h).max()<8100
atlas=dict(version=1,image=image,terrain=dem,tiles={})
for stride,num in [(1,8),(4,4)]:
    # Average over the footprint only for the overview. Native blocks retain all WAC samples.
    z=h if stride==1 else h.reshape(1900,4,1900,4).mean(axis=(1,3))
    b=wac if stride==1 else np.rint(wac.reshape(1520,4,1520,4).mean(axis=(1,3))).astype('u1')
    m=len(z)//num
    n=len(b)//num
    for j in range(num):
        for i in range(num):
            heights=np.rint(z[j*m:(j+1)*m,i*m:(i+1)*m]*4).astype('<i2')
            photo=b[j*n:(j+1)*n,i*n:(i+1)*n]
            delta=np.diff(heights,axis=1,prepend=np.zeros((m,1),dtype='<i2'))
            raw=zlib.compress(delta.tobytes()+photo.tobytes(),6)
            key=hashlib.sha256(raw).hexdigest()
            (root/key).write_bytes(raw)
            atlas['tiles'][f'{stride}/{i}/{j}']=dict(id=key,size=len(raw))
overview=np.rint(wac.reshape(608,10,608,10).mean(axis=(1,3))).astype('u1')
raw=zlib.compress(overview.tobytes(),6)
key=hashlib.sha256(raw).hexdigest()
(root/key).write_bytes(raw)
atlas['tiles']['overview']=dict(id=key,size=len(raw))
Path('dist/polar-region.json').write_text(json.dumps(atlas,separators=(',',':'))+'\n')
print(len(atlas['tiles']),sum(t['size'] for t in atlas['tiles'].values()))
