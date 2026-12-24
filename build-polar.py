"""Read PDS TIFF directories and GSFC DEM block indexes, with curl and Python 3.11."""
import sys, subprocess, re, struct, json, math
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True)
def read(url,start,count):
    file=cache/(url.split('/')[-1]+f'-{start}-{count}')
    if not file.exists() or file.stat().st_size!=count:
        subprocess.run(['curl','--max-time','50','-fsSL','--retry','2','--max-filesize',str(count),'-r',f'{start}-{start+count-1}',url,'-o',str(file)],check=True)
    assert file.stat().st_size==count
    return file.read_bytes()

def nac(name):
    url='https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/EXTRAS/BROWSE/NAC_POLE/NAC_POLE_SOUTH_CM_MAX/NAC_POLE_SOUTH_CM_MAX_P'+name+'.PYR.TIF'
    b=read(url,0,16)
    big=b[2]==43
    off='Q' if big else 'I'
    offset=struct.unpack_from('<'+off,b,8 if big else 4)[0]
    f=read(url,offset,1700000)
    tags={}
    for j in range(struct.unpack_from('<Q' if big else '<H',f,0)[0]):
        tag,ty,n,x=struct.unpack_from('<HHQQ' if big else '<HHII',f,8+20*j if big else 2+12*j)
        tags[tag]=x
    w,h=tags[256],tags[257]
    m=math.ceil(w/256)*math.ceil(h/256)
    assert tags[322]==tags[323]==256 and tags[258]==8 and tags[259]==1
    if name=='892S1350' and 33922 not in tags:
        # The matching full-resolution 892S1350.TIF has its NW corner at (0,0).
        assert w==h==45488
        coords=[0]*6
    else:
        coords=struct.unpack_from('<6d',f,tags[33922]-offset)
        assert struct.unpack_from('<d',f,tags[33550]-offset)[0]==1
    offsets=struct.unpack_from('<'+str(m)+off,f,tags[324]-offset)
    assert all(v==(16 if big else 8)+65536*i for i,v in enumerate(offsets)),(name,offsets[:6])
    out=[name,w,h,coords[3],coords[4],16 if big else 8]
    print(out,flush=True)
    return out
names=sorted(set(re.findall(r'title="NAC_POLE_SOUTH_CM_MAX_P(\d+S\d+)',subprocess.check_output(['curl','-fsSL','https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_POLE_SOUTH_CM_MAX']).decode())))
assert len(names)==40
with ThreadPoolExecutor(5) as pool:
    tiles=list(pool.map(nac,names))
(cache/'dem.hdr').write_bytes(read('https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_83S_10MPP_ADJ.TIF',0,600000))
from PIL import Image
Image.MAX_IMAGE_PIXELS=6000000000
dem=Image.open(cache/'dem.hdr')
t=dem.tag_v2
assert dem.size==(43280,43280) and t[259]==8 and t[317]==3 and t[322]==t[323]==512
assert t[33922][3:5]==(-216400,216400) and t[33550][0]==10
Path('server/polar.json').write_text(json.dumps(dict(images=tiles,dem=list(zip(t[324],t[325]))),separators=(',',':'))+'\n')
Path('dist/afs-polar-index.js').write_text('const AFSPolarIndex='+json.dumps(tiles)+';\nif(typeof module==="object")module.exports=AFSPolarIndex;\n')
