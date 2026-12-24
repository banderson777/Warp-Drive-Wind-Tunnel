"""Receive-only API contract and continuity tests. No RF equipment needed."""
from pathlib import Path
import runpy, sys, tempfile, json
from types import SimpleNamespace
from unittest.mock import patch

bridge=runpy.run_path(str(Path(__file__).parent / 'dist' / 'afs-sdr.py'))
args=SimpleNamespace(device="driver=mock,serial=17",rate=2000000,frequency=2492028000,
                     channel=0,gain=22,demo=False,seconds=.01)
class Receiver:
    def __init__(self,params):
        assert params=={'driver':'mock','serial':'17'}
        self.done=0
        self.closed=False
        devices.append(self)
    def setSampleRate(self,d,c,v):
        self.rate=v
    def setFrequency(self,d,c,v):
        self.freq=v
    def setGain(self,d,c,v):
        assert (d,c,v)==(1,0,22)
    def getSampleRate(self,d,c):
        return self.rate
    def getFrequency(self,d,c):
        return self.freq
    def setupStream(self,d,fmt,channels):
        assert (d,fmt,channels)==(1,'CF32',[0])
        return 'rx'
    def activateStream(self,stream):
        self.active=True
        return 0
    def readStream(self,stream,bufs,n,timeoutUs):
        assert self.active and stream=='rx'
        size=min(n,4096)
        bufs[0][:size]=.125+.5j
        t=round(self.done*1e9/self.rate)
        if self.done and fault=='gap':
            t+=70000
        self.done+=size
        return SimpleNamespace(ret=-4 if fault=='overflow' else size,flags=2,timeNs=t)
    def deactivateStream(self,stream):
        self.active=False
    def closeStream(self,stream):
        self.closed=True

devices=[]
driver=SimpleNamespace(Device=Receiver,SOAPY_SDR_RX=1,SOAPY_SDR_CF32='CF32',SOAPY_SDR_HAS_TIME=2)
with patch.dict(sys.modules,{'SoapySDR':driver}):
    for fault in ['good','gap','overflow']:
        raw=bytearray()
        try:
            rate,freq,kind,n,first=bridge['capture'](args,.01,raw.extend)
            assert fault=='good' and n==20000 and len(raw)==8*n and first==0 and kind=='radio'
        except RuntimeError:
            assert fault!='good'
        assert devices[-1].closed and not devices[-1].active
    with tempfile.TemporaryDirectory() as tmp:
        args.record=str(Path(tmp)/'test')
        args.demo=True
        bridge['record'](args)
        assert Path(args.record+'.sigmf-data').stat().st_size==160000
        assert json.loads(Path(args.record+'.sigmf-meta').read_text())['global']['core:datatype']=='cf32_le'
        try:
            bridge['record'](args)
            raise AssertionError('reused existing prefix')
        except FileExistsError:
            pass
print('SDR driver contract, gap, overflow and file safety checks passed.')
