"""Create the Horizons vector snapshots and the Moon-to-Earth frame translation.
Run with the directory containing cached data, naif0012.tls (leap.tls) and de440s.bsp (lunar-de440s.bsp).
Optional --fetch uses sequential JPL requests with the product contact. Stop on errors and respect JPL rate limits.
"""
from pathlib import Path
from datetime import datetime,timezone,timedelta
import json,base64,hashlib,struct,sys,time,urllib.request
import spiceypy as sp
import numpy as np
root=Path(__file__).resolve().parents[1]/'dist'
cache=Path(sys.argv[1])
sources=[
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-1176%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272022-11-16%27&STOP_TIME=%272023-01-17%27&STEP_SIZE=%274%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-1023%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272022-11-20%27&STOP_TIME=%272022-12-07%27&STEP_SIZE=%271%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-192%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272022-11-16%27&STOP_TIME=%272022-12-12%27&STEP_SIZE=%272%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-193%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272022-11-16%27&STOP_TIME=%272022-12-12%27&STEP_SIZE=%272%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-1176%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272026-04-02%27&STOP_TIME=%272026-04-11%27&STEP_SIZE=%272%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-192%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272026-04-02%27&STOP_TIME=%272026-04-11%27&STEP_SIZE=%272%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES",
 "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%27-193%27&OBJ_DATA=NO&MAKE_EPHEM=YES&EPHEM_TYPE=VECTORS&CENTER=%27500%40301%27&START_TIME=%272026-04-02%27&STOP_TIME=%272026-04-11%27&STEP_SIZE=%272%20m%27&REF_PLANE=FRAME&REF_SYSTEM=ICRF&VEC_CORR=NONE&TIME_TYPE=UT&OUT_UNITS=KM-S&VEC_TABLE=2&CSV_FORMAT=YES"
]
catalog={}
def epoch(d):
    return int(datetime.fromisoformat(d).replace(tzinfo=timezone.utc).timestamp()*1000)
def package(key,origin,states,source,digest,step=600,scale=10000):
    # Keep exact grid points around burns and fast periapses. Coarsen a smooth
    # interval only if every omitted source position agrees to within 1 meter.
    a=np.array(states,float)
    def divide(i,j):
        if j-i==1:return [i]
        if (j-i)*step<=1800:
            u=np.arange(1,j-i)[:,None]/(j-i)
            p=a[i,:3]+u*u*(3-2*u)*(a[j,:3]-a[i,:3])+(j-i)*step*u*(1-u)*((1-u)*a[i,3:]-u*a[j,3:])
            if np.max(np.linalg.norm(p-a[i+1:j,:3],axis=1))<.001:return [i]
        mid=(i+j)//2
        return divide(i,mid)+divide(mid,j)
    last=len(a)-1
    keep=divide(0,last)+[last] if key!='earth' else list(range(last+1))
    raw=bytearray()
    for j in keep:
        raw.extend(struct.pack('<7i',j*step,*[round(v*(scale if i<3 else 1e8)) for i,v in enumerate(a[j])]))
    print(key,len(keep),'of',len(a))
    catalog.setdefault(key,[]).append(dict(epoch=origin,scale=scale,span=last*step,step=step,url=source,sha256=digest,bytes=base64.b64encode(raw).decode('ascii')))
for i,(name,code) in enumerate([('capstone',-1176),('orion1',-1023),('p1',-192),('p2',-193),('capstone',-1176),('p1',-192),('p2',-193)]):
    file=cache/f'closefleet{i}.json'
    step=[240,60,120,120,120,120,120][i]
    if '--fetch' in sys.argv:
        time.sleep(2)
        req=urllib.request.Request(sources[i],headers={'User-Agent':'GravitationalResearchPlatform/50 (+https://gravitational-research-platform.ben-anderson534104.chatgpt.site/)'})
        with urllib.request.urlopen(req,timeout=60) as r:file.write_bytes(r.read())
    raw=file.read_bytes()
    data=json.loads(raw)
    assert data['signature']=={'source':'NASA/JPL Horizons API','version':'1.2'} and not data.get('error')
    txt=data['result']
    assert all(t in txt for t in [f'({code})','Center body name: Moon (301)','GEOMETRIC cartesian states','Reference frame : ICRF','Output units    : KM-S','JDUT'])
    lines=txt.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
    states=[]
    for j,line in enumerate(lines):
        fields=line.split(',')
        ms=round((float(fields[0])-2440587.5)*86400000)
        if j==0:start=ms
        assert ms==start+j*1000*step
        states.append(fields[2:8])
    package(name,start,states,sources[i],hashlib.sha256(raw).hexdigest(),step)
sp.furnsh(str(cache/'leap.tls'))
de=cache/'lunar-de440s.bsp'
sp.furnsh(str(de))
first=datetime(2026,4,4)
earth=[sp.spkgeo(399,sp.str2et((first+timedelta(minutes=10*i)).isoformat()),'J2000',301)[0] for i in range(144*6+1)]
package('earth',epoch(first.isoformat()),earth,'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp',hashlib.sha256(de.read_bytes()).hexdigest(),600,1000)
out=root/'afs-fleet-data.js'
out.write_text("'use strict';\nconst FleetData="+json.dumps(catalog,separators=(',',':'))+";\nif(typeof module==='object')module.exports=FleetData;\n",encoding='ascii')
print(out.name,out.stat().st_size)
