"""Rebuild the April 2 LRO range reductions with NumPy and SpiceyPy.
Usage: python research/lro-tracking.py CACHE [--fetch]
Then run node research/lro-tracking.cjs CACHE from the repository root.
"""
from pathlib import Path
import hashlib, sys, json, urllib.request, math
import numpy as np
import spiceypy as sp

cache = Path(sys.argv[1]).resolve()
cache.mkdir(parents=True, exist_ok=True)
rss = 'https://pds-geosciences.wustl.edu/lro/lro-l-rss-1-tracking-v1/lrors_0001/data/'
naif = 'https://naif.jpl.nasa.gov/pub/naif/'
sources = {}
def obtain(url, name=None):
    name = name or url.split('/')[-1]
    f = cache/name
    if not f.exists() and '--fetch' in sys.argv:
        urllib.request.urlretrieve(url, f)
    sources[name] = dict(url=url,sha256=hashlib.sha256(f.read_bytes()).hexdigest())
    return f

for key,name in [('lsk/naif0012.tls','leap.tls'),('spk/planets/de440s.bsp','lunar-de440s.bsp'),
                 ('pck/earth_620120_260806.bpc',None)]:
    sp.furnsh(str(obtain(naif+'generic_kernels/'+key,name)))
sp.furnsh(str(obtain(naif+'pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2012076_2012169_v01.bsp')))
radio=sp.georec(math.radians(115+20/60+55.2395/3600),math.radians(-29-2/60-44.7798/3600),.25047,6378.137,1/298.257223563)
laser=np.array([-2389.008,5043.332,-3078.526])
epoch=sp.str2et('2012-04-02T00:00:00')
c=sp.clight()
def state(body,t,origin=0):
    return sp.spkgeo(body,t,'J2000',origin)[0]
def station(site,t):
    offset=sp.pxform('ITRF93','J2000',t)@site
    return state(399,t)[:3]+offset,offset
def distance(x):
    return math.sqrt(x@x)
def light(ground,offset,sat,t):
    line=sat-ground
    r=distance(line)
    # Approximate neutral atmosphere and first-order static monopole path delays.
    excess=.0023/max(.1,line@offset/(r*distance(offset)))
    for body,gm in [(10,132712440041.28),(399,398600.4355),(301,4902.8)]:
        center=state(body,t)[:3]
        s=distance(ground-center)+distance(sat-center)
        excess+=2*gm/c**2*math.log((s+r)/(s-r))
    return (r+excess)/c

def predict(sec,down):
    # TDB-UTC variation evaluated apart from the large epoch to preserve precision.
    delta=sp.deltet(epoch+sec,'ET')-sp.deltet(epoch,'ET')
    et=epoch+sec+delta
    station0=radio if down else laser
    a,u=station(station0,et)
    lag=1.25
    sign=-1 if down else 1
    for _ in range(4):
        bounce=et+sign*lag
        sat=state(-85,bounce)[:3]
        lag=light(a,u,sat,bounce)
    los=(sat-a)/distance(sat-a)
    if down:
        up=lag
        for _ in range(4):
            b,w=station(radio,bounce-up)
            up=light(b,w,sat,bounce)
        los=.5*(los+(sat-b)/distance(sat-b))
        lag=.5*(lag+up-(sp.deltet(et,'ET')-sp.deltet(bounce-up,'ET')))
    else:
        lag+=delta
    return bounce-epoch,lag,los.tolist()

files=[[1139,1143,1147,1151,1155,1159,1203,1207],
       [1328,1332,1336,1340,1344,1348,1352,1356,1400,1404,1408,1412,1416,1420,1424],
       [1538,1542,1546,1550,1554,1558]]
windows=[]
for part,group in enumerate(files):
    sensors=[[],[]]
    count=0
    for close in group:
        b=obtain(rss+f'trk/lro_sm_21/2012093/lsutdf_005901_103_2012_093_{close}.trk').read_bytes()
        assert len(b)%75==0
        for i in range(0,len(b),75):
            row=b[i:i+75]
            assert row[:3]==bytes([13,10,1]) and row[5:10]==bytes([12,0,59,0,1]) and row[47]==103
            count+=1
            if not row[50]&1 or row[50]&64: continue
            sec=int.from_bytes(row[10:14],'big')-92*86400+int.from_bytes(row[14:18],'big')/1e6
            rt=int.from_bytes(row[26:32],'big')/256e9
            assert 2<rt<3
            t,dt,los=predict(sec,True)
            sensors[0].append([t,(rt/2-dt)*c*1000,*los])
    name=['1140','1326','1538'][part]
    shots=obtain(rss+f'range/full_rate/lro_sm_21/7090_20120402{name}.fr').read_text().splitlines()
    for line in shots:
        if not line.startswith('10 '): continue
        tx,rx=map(float,line.split()[1:3])
        t,dt,los=predict(tx,False)
        sensors[1].append([t,(rx-tx-dt)*c*1000,*los])
    bins=[]
    for kind,rows in enumerate(sensors):
        data=np.array(rows)
        print(name,kind,len(rows),np.percentile(data[:,1],[0,5,50,95,100]),flush=True)
        tags=(data[:,0]//15).astype(int)
        for tag in np.unique(tags):
            z=data[tags==tag]
            bins.append([int(tag),kind,len(z),*np.median(z,axis=0).tolist()])
    lo=int(min(a[3] for a in bins))-1
    hi=int(max(a[3] for a in bins))+6
    grid=[]
    for t in range(lo,hi,5):
        et=epoch+t
        sc=state(-85,et)
        y=state(-85,et,301)
        # Leading external potential and barycentric velocity, kept separate from lunar gravity.
        ext=-132712440041.28/distance(state(-85,et,10)[:3])-398600.4355/distance(state(-85,et,399)[:3])
        grid.append([t,*y.tolist(),ext,-.5*(sc[3:]@sc[3:])])
    windows.append(dict(bins=bins,grid=grid,totalRadio=count,radio=len(sensors[0]),laser=len(sensors[1])))
(cache/'lro-reduced.json').write_text(json.dumps(dict(epoch=epoch,windows=windows,sources=sources)))
