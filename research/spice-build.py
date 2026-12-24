"""Build the pinned lunar kernel catalog and failover week with spiceypy. Run from project root."""
from pathlib import Path
import json,sys,re,struct,base64,hashlib
import spiceypy as sp
from datetime import datetime,timedelta
cache=Path(sys.argv[1])
root=Path(__file__).resolve().parents[1]/'dist'
names=re.findall(r'href="(lrorg_\d{7}_\d{7}_v\d+.bsp)"',(cache/'lro-list.htm').read_text())
assert len(names)>=68
grail=['grail_120301_120529_nav_v01.bsp','grail_120529_120830_nav_v01.bsp','grail_120830_121217_nav_v01.bsp']
lro='lrorg_2012076_2012169_v01.bsp'
def save(file,var,data):
    (root/file).write_text("'use strict';\nconst "+var+'='+json.dumps(data,separators=(',',':'))+";\nif(typeof module==='object')module.exports="+var+";\n",encoding='ascii')
def encode(b):
    return base64.b64encode(b).decode('ascii')
for name in ['leap.tls','moon_080317.tf','moon421.bpc',lro,grail[0]]:
    sp.furnsh(str(cache/name))
pck=(cache/'moon421.bpc').read_bytes()
t0,dt,size,n=struct.unpack_from('<dddd',pck,(221284-4)*8)
assert dt==691200 and size==32
i,j=[int((sp.str2et(f'{year}-01-01T00:00:00')-t0)/dt) for year in (2009,2050)]
j+=1
frame={'start':t0+i*dt,'bytes':encode(pck[5120+i*256:5120+j*256]),'sha256':hashlib.sha256(pck).hexdigest()}
catalog={'lro':names,'grail':{},'pck':frame}
for file in grail:
    rows=[]
    with (cache/file).open('rb') as f:
        assert f.read(8)==b'DAF/SPK '
        f.seek(76)
        rec=struct.unpack('>i',f.read(4))[0]
        while rec:
            f.seek((int(rec)-1)*1024)
            rec,_,n=struct.unpack('>ddd',f.read(24))
            for _ in range(int(n)):
                a,b,target,origin,frameid,kind,first,last=struct.unpack('>dd6i',f.read(40))
                if target not in (-177,-181):continue
                assert (origin,frameid,kind)==(301,1,1)
                rows.append([a,b,target,first,last])
    for target in [-177,-181]:
        group=sorted(r for r in rows if r[2]==target)
        print(file,target,len(group),sp.et2utc(group[0][0],'ISOC',2),sp.et2utc(group[-1][1],'ISOC',2),'gaps',sum(x[1]<y[0] for x,y in zip(group,group[1:])))
    catalog['grail'][file]=rows
save('afs-spice-index.js','SpiceIndex',catalog)
# Stored J2000 vectors in millimeters and micrometers per second. Include four guard samples per side.
first=sp.str2et('2012-04-01T00:00:00')-120
samples={}
for target in [-85,-177,-181]:
    buf=bytearray()
    for k in range(7*2880+9):
        # Use exact UTC grid points, especially at navigation arc transitions.
        stamp=datetime(2012,4,1)+timedelta(seconds=30*k-120)
        pos=sp.spkgeo(target,sp.str2et(stamp.isoformat()),'J2000',301)[0]
        buf.extend(struct.pack('<6i',*[round(v*(1e6 if i<3 else 1e9)) for i,v in enumerate(pos)]))
    samples[target]=encode(buf)
save('afs-spice-week.js','SpiceWeek',dict(start=first,vectors=samples))
