"""Emulated TX stream contract checks. This test never loads an SDR driver."""
import runpy
from pathlib import Path
from types import SimpleNamespace as NS
import numpy as np
api=runpy.run_path(str(Path(__file__).parent/'dist'/'afs-cable.py'))
S=NS(SOAPY_SDR_TX=0,SOAPY_SDR_CF32='CF32',SOAPY_SDR_END_BURST=2,SOAPY_SDR_TIMEOUT=-1,SOAPY_SDR_NOT_SUPPORTED=-5)
class Fixture:
    def __init__(self,fault):
        self.fault=fault
        self.started=self.stopped=self.closed=False
        self.count=0
        self.ends=0
    def getNumChannels(self,*a): return 1
    def getGainRange(self,*a): return NS(minimum=lambda: -5.)
    def hasGainMode(self,*a): return False
    def setGain(self,d,c,value): assert value==-5.
    def getGain(self,*a): return 9 if self.fault=='gain' else -5.
    def setSampleRate(self,d,c,value): self.rate=value
    def getSampleRate(self,*a):return self.rate+(self.fault=='rate')
    def setFrequency(self,d,c,value): assert value==2492028000
    def getFrequency(self,*a):return 2492028000+100*(self.fault=='carrier')
    def setupStream(self,d,t,c):
        assert d==S.SOAPY_SDR_TX and t=='CF32' and c==[0]
        return 'tx'
    def getStreamMTU(self,s):return 256
    def activateStream(self,s):
        assert not self.started
        self.started=True
        return 0
    def writeStream(self,s,bufs,n,flags,timeoutUs):
        assert self.started and not self.stopped and len(bufs[0])==n
        assert np.array_equal(bufs[0],samples[self.count:self.count+n])
        if self.fault=='cancel':
            raise KeyboardInterrupt()
        if self.fault=='underrun':
            return NS(ret=-7)
        if self.fault=='timeout':return NS(ret=0)
        if flags==2:
            self.ends+=1
            if self.fault=='short':return NS(ret=n-1)
        elif self.count==0:n//=2
        self.count+=n
        return NS(ret=n)
    def readStreamStatus(self,s,timeoutUs):
        if self.fault=='badstatus':return NS(ret=-7,flags=0)
        if self.fault=='unsupported':return NS(ret=-5,flags=0)
        return NS(ret=0,flags=2) if self.ends else NS(ret=-1,flags=0)
    def deactivateStream(self,s):
        self.stopped=True
        return 0
    def closeStream(self,s):self.closed=True

def confirm(g):
    assert g==-5
    if fault=='abort':raise KeyboardInterrupt()
samples=np.linspace(0,.01,50000,dtype=np.complex64)
for fault in ['ok','abort','gain','carrier','rate','cancel','underrun','short','timeout','badstatus','unsupported']:
    dev=Fixture(fault)
    try:
        result=api['send_once'](S,dev,0,20460000,samples,confirm)
        assert fault in ('ok','unsupported')
        assert (result=='burst-acknowledged')==(fault=='ok')
        assert dev.count==len(samples) and dev.ends==1
    except (ValueError,KeyboardInterrupt):
        assert fault not in ('ok','unsupported')
    if fault in ('abort','gain','carrier','rate'):assert not dev.started
    if dev.started:assert dev.stopped and dev.closed
for values in [(0,1,-10),(0,0,10),(None,0,1),(0,1,float('nan'))]:
    try:
        api['safety'](*values)
        raise AssertionError('accepted invalid setup')
    except ValueError:pass
assert api['safety'](0,50,-20)==30
print('Emulated TX, readback, cancellation, underrun, partial writes, finalization and safety checks passed.')
