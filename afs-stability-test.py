"""Independent numeric and driver-contract checks. Uses only synthetic samples."""
import json
from pathlib import Path
import runpy
import subprocess
import tempfile
from types import SimpleNamespace as NS
from unittest.mock import patch
import numpy as np

root=Path(__file__).resolve().parent
api=runpy.run_path(str(root/'dist'/'afs-stability.py'))
def fails(fn,reason):
    try:
        fn()
    except ValueError as exc:
        assert reason in str(exc),exc
        return
    raise AssertionError('Expected '+reason)

class Radio:
    def __init__(self):
        self.t=0
        self.locked=True
    def getHardwareTime(self,what):
        self.t+=1
        return self.t*1000000003
    def getTimeSource(self): return 'external'
    def getClockSource(self): return 'external'
    def readSensor(self,key): return self.locked
    def hasHardwareTime(self,what): return what=='PPS'
with patch('time.sleep',lambda t:None):
    d=Radio()
    assert list(api['pps_samples'](d,3))==[(0,0),(1,3),(2,6),(3,9)]
    d.locked=False
    fails(lambda:list(api['pps_samples'](d,3)),'lock lost')
    d=Radio()
    edges=iter([0,1000000000,3000000000])
    d.getHardwareTime=lambda what:next(edges)
    fails(lambda:list(api['pps_samples'](d,3)),'Missing edge')

wave=(.2*np.exp(2j*np.pi*125050*np.arange(50000)/1e6)).astype(np.complex64)
phase=np.array(list(api['phases']([wave,-wave])))
np.testing.assert_allclose(phase[:,1],phase[:,0]*2*np.pi*50,atol=1e-6)
decimated=np.array(list(api['averaged'](api['phases']([wave,-wave]),100)))
np.testing.assert_allclose(decimated[:,1],phase[:,1].reshape(10,10).mean(axis=1))
np.testing.assert_allclose(decimated[:,0],np.arange(10)*.01)
fails(lambda:list(api['phases']([wave,wave])),'Phase step')
fails(lambda:list(api['phases']([wave*8])),'clipping')
fails(lambda:list(api['phases']([wave*0])),'Weak')
with tempfile.TemporaryDirectory() as folder:
    f=Path(folder)/'log.csv'
    args=NS(output=f,input='pps',seconds=86400,radio='TEST',clock='Clock',standard='Standard',demo=True)
    api['record'](args)
    fails(lambda:api['record'](args),'new CSV')
    def parse():
        return json.loads(subprocess.check_output(['node','-e',"""
const s=require('./dist/afs-stability');
let r=s.csv(require('fs').readFileSync(process.argv[1],'utf8'),{radio:'A',clock:'B',standard:'C',hz:10000000});
s.validate(r);console.log(JSON.stringify(r));""",str(f)],cwd=root))
    run=parse()
    assert run['n']==86401 and run['source']=='demo'
    t=np.arange(8192)*.001
    rng=np.random.default_rng(155)
    x=2.3*t+.002*t*t+np.sin(2*np.pi*125*t)*.1+.01*rng.normal(size=len(t))
    phi=x*2*np.pi*1e7*1e-9
    np.savetxt(f,np.c_[t,phi],delimiter=',',header='elapsed_s,phase_rad',comments='')
    run=parse()
    coeff=np.polyfit(t-t.mean(),x,2)
    np.testing.assert_allclose([run['slope'],run['aging']],[coeff[1],coeff[0]*172800],rtol=1e-8)
    for tau,adev,count in run['adev']:
        m=round(tau*1000)
        freq=np.diff(x)*1e-6
        averaged=np.convolve(freq,np.ones(m)/m,mode='valid')
        ref=np.sqrt(.5*np.mean((averaged[m:]-averaged[:-m])**2))
        assert count==len(t)-2*m
        np.testing.assert_allclose(adev,ref,rtol=1e-8)
    w=np.hanning(1025)[:-1]
    powers=[]
    for j in range(0,len(t)-1023,512):
        u=phi[j:j+1024]
        trend=np.polyval(np.polyfit(np.arange(len(u)),u,1),np.arange(len(u)))
        powers.append(abs(np.fft.rfft((u-trend)*w))**2/(1000*(w@w)))
    reference=10*np.log10(np.mean(powers,axis=0)[2:-1])
    np.testing.assert_allclose(run['noise']['levels'],reference,atol=.000006)
    assert (np.argmax(reference)+2)*1000/1024==125
    print('PPS, lock loss, missing edges, CW phase, 24 h demo, independent slope, frequency drift, overlapping Allan and all 510 Welch bins passed.')
