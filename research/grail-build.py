"""Regenerate the offline mission data from NASA PDS. Usage: python research/grail-build.py CACHE_DIR [--fetch]"""
import sys, json, hashlib, urllib.request
from pathlib import Path
from decimal import Decimal
cache=Path(sys.argv[1])
cache.mkdir(parents=True,exist_ok=True)
base='https://pds-geosciences.wustl.edu/grail/'
day=base+'grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/2012_04_01/'
sha=base+'grail-l-lgrs-5-rdr-v1/grail_1001/shadr/'
sources={}
def fetch(url,name,size=None):
    f=cache/name
    if '--fetch' in sys.argv:
        req=urllib.request.Request(url,headers={'Range':f'bytes=0-{size-1}'} if size else {})
        with urllib.request.urlopen(req,timeout=90) as r:
            f.write_bytes(r.read(size) if size else r.read())
    b=f.read_bytes()
    sources[url]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
    return b.decode('ascii')
data={'sources':sources,'tracks':[],'models':{}}
for sat in 'ab':
    track={}
    for key,dt,first,n in [('gnv',60,6,1440),('clk',10,0,8640)]:
        name=f'{key}1b_2012_04_01_{sat}_04.asc'
        header,rows=fetch(day+name,name).split('END OF HEADER')
        assert 'GRAIL '+sat.upper() in header and 'JPL' in header
        rows=[r.split() for r in rows.splitlines() if r.strip()]
        assert len(rows)==n
        for i,r in enumerate(rows):
            assert int(r[0])==386510400+first+i*dt and r[-1]=='00000000'
        if key=='gnv':
            assert all(r[2]=='M' for r in rows)
            # mm and micrometers per second, lunar body axes
            track[key]=[round(float(r[k])*scale) for r in rows for k,scale in
                        [(3,1000),(4,1000),(5,1000),(9,1000000),(10,1000000),(11,1000000)]]
        else:
            # signed eps_time excess above 65 seconds, in ps
            track[key]=[round((Decimal(r[3])-65)*10**12) for r in rows]
    data['tracks'].append(track)
for source,name,degree in [('0900c','m-grgm.tab',90),('1200a','m1200.tab',180)]:
    lines=fetch(sha+'gggrx_'+source+'_sha.tab',name,2300001).splitlines()
    R,gm,_,N,order,norm,*_=lines[0].split(',')
    assert int(norm)==1 and float(R)==1738 and int(order)==int(N)==int(source[:-1])
    coeff=[]
    rows=iter(lines[1:])
    for l in range(1,degree+1):
        for m in range(l+1):
            a,b,C,S,*_=next(rows).split(',')
            assert (int(a),int(b))==(l,m)
            if l>1: coeff.extend([float(C),float(S)])
    data['models']['grgm'+source.lstrip('0')]={'gm':float(gm),'degree':degree,'coeff':coeff}
out=Path(__file__).resolve().parents[1]/'dist'/'afs-grail-data.js'
out.write_text("'use strict';\nconst GrailData="+json.dumps(data,separators=(',',':'))+
               ";\nif(typeof module==='object')module.exports=GrailData;\n",encoding='ascii')
print(out.name,out.stat().st_size)
