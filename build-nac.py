"""Extract registered LROC science samples from NASA PDS uncompressed GeoTIFF strips.
Python 3.11+, NumPy, Pillow (metadata only), curl. No generated topography.
"""
from pathlib import Path
import sys, subprocess, json, hashlib, base64
from PIL import Image
import numpy as np
Image.MAX_IMAGE_PIXELS = 650000000
root = 'https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/'
cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True)
# NAIF moon_080317.tf, pxform(MOON_ME_DE421, MOON_PA_DE421).
rotation = np.array([[.999999873,.000329286,-.000380869119],
                     [-.000329285422,.999999946,.00000157985579],
                     [.000380869619,-.00000145444094,.999999927]])
radius = 1737400

def get(url,start,count):
    path = cache / (url.split('/')[-1]+f'-{start}-{count}')
    if not path.exists() or path.stat().st_size != count:
        subprocess.run(['curl','-fLsS','--retry','3','--max-filesize',str(count),
                        '-r',f'{start}-{start+count-1}',url,'-o',str(path)],check=True)
    assert path.stat().st_size == count
    return path

def swath(mission,name,latitude):
    layer = 'NAC_DTM_APOLLO'+str(mission)
    urls = [root+'DATA/SDP/NAC_DTM/APOLLO'+str(mission)+'/'+layer+'.TIF',
            root+'EXTRAS/BROWSE/NAC_DTM/APOLLO'+str(mission)+'/'+layer+'_'+name+'_50CM.TIF']
    out = []
    for j,url in enumerate(urls):
        im = Image.open(get(url,0,700000))
        tag = im.tag_v2
        assert tag[259]==tag[278]==1 and im.mode==['F','L'][j]
        step=[2,.5][j]
        assert abs(tag[33550][0]-step)<1e-5
        left,top=tag[33922][3:5]
        std=tag[34736][2]
        line=round((top-radius*np.radians(latitude)-450)/step)
        h=int(900/step)
        offsets=tag[273]
        assert 0<line<line+h<im.height and offsets[line+h]-offsets[line]==im.width*h*[4,1][j]
        data=get(url,offsets[line],offsets[line+h]-offsets[line]).read_bytes()
        a=np.frombuffer(data,dtype=['<f4','u1'][j]).reshape(h,im.width)
        out.append((a,left,top-line*step))
    return out,urls,std

missions=[(15,'M111571816',26.135),(11,'M150361817',.707)]
regions=[]
for m,(i,j),name,regional in zip(missions,[(2268,315),(1248,315)],['Hadley','Tranquillitatis'],[4,1]):
    [(d,left,top),(photo,west,north)],urls,std=swath(*m)
    X,Y=left+2*i+1,top-2*j-1
    lat,lon=Y/radius,np.pi+X/(radius*np.cos(np.deg2rad(std)))
    center=rotation @ [np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)]
    r,c=round((north-Y)*2),round((X-west)*2)
    assert max(abs((north-Y)*2-r),abs((X-west)*2-c))<1e-4
    ortho=photo[r-194:r+194,c-194:c+194]
    dtm=d[j-96:j+97,i-96:i+97].astype(float)
    assert dtm.shape==(193,193) and dtm.min()>-3000 and ortho.shape==(388,388) and ortho.min()>0
    def encode(a):
        return base64.b64encode(a.tobytes()).decode()
    cm=np.rint(dtm*100).astype('<i4')
    delta=np.diff(cm.ravel(),prepend=cm[0,0])
    assert abs(delta).max()<32768
    item=dict(name=name,lat=np.degrees(np.arcsin(center[2])),lon=np.degrees(np.arctan2(center[1],center[0])),
              me_lat=np.degrees(lat),me_lon=np.degrees(lon),base=int(cm[0,0]),regional=regional,
              sources=urls,ortho_sha256=hashlib.sha256(ortho.tobytes()).hexdigest(),
              height_sha256=hashlib.sha256(cm.tobytes()).hexdigest())
    print(item['name'],item['lat'],item['lon'],dtm.min(),dtm.max())
    regions.append(dict(**item,delta=encode(delta.astype('<i2')),pixels=encode(ortho)))
data=dict(size=193,step=.002,radius=1737.4,regions=regions,source='NASA/GSFC/Arizona State University LROC NAC')
Path('dist/afs-nac-data.js').write_text("// LROC NAC science samples. See build-nac.py.\nconst AFSNacData="+json.dumps(data,separators=(',',':'))+";\nif(typeof module==='object')module.exports=AFSNacData;\n",encoding='ascii')
