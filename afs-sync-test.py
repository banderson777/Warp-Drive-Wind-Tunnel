"""No radio drivers. Loop back actual player samples with deterministic faults."""
import json
from pathlib import Path
import runpy
import subprocess
from types import SimpleNamespace as NS
import numpy as np

root=Path(__file__).resolve().parent
api=runpy.run_path(str(root/'dist'/'afs-sync.py'))
S=NS(SOAPY_SDR_RX=1,SOAPY_SDR_TX=0,SOAPY_SDR_HAS_TIME=4,SOAPY_SDR_END_BURST=2,
     SOAPY_SDR_CF32='CF32',SOAPY_SDR_TIMEOUT=-1,SOAPY_SDR_NOT_SUPPORTED=-5)
rate=16000000
def fails(fn,part):
    try:
        fn()
    except ValueError as e:
        assert part in str(e),e
        return
    raise AssertionError('Expected '+part)

class Device:
    def __init__(self,fault=''):
        self.fault=fault
        self.closed=False
        self.n=0
    def readSensor(self,s):return 'false' if self.fault=='lock' else 'true'
    def getClockSource(self):return 'external'
    def getTimeSource(self):return 'external'
    def getHardwareTime(self,what=''):
        if what=='PPS':return 11000000000 if self.fault!='pps' else 10000000000
        return 11200000000
    def setupStream(self,d,t,c):return d
    def activateStream(self,s,*args):
        if s==1:assert args==(6,12995000000,len(self.iq))
        else:assert not args
        return 0
    def getStreamMTU(self,*a):return 2048
    def writeStream(self,s,bufs,n,flags,timeoutUs,**kw):
        if n==0:
            assert flags==2 and not kw
            self.aborted=True
            return NS(ret=0)
        assert kw==({'timeNs':13000000000} if not self.n else {})
        assert bool(flags&4)==(not self.n)
        assert np.array_equal(bufs[0],self.iq[self.n:self.n+n])
        self.n+=n
        assert bool(flags&2)==(self.n==len(self.iq))
        return NS(ret=n)
    def readStreamStatus(self,*a,**kw):
        if self.fault=='ack':return NS(ret=-5,flags=0)
        return NS(ret=0,flags=2) if self.n==len(self.iq) else NS(ret=-1,flags=0)
    def readStream(self,s,bufs,n,timeoutUs):
        stamp=12995000000+round(self.n*1e9/rate)
        if self.fault=='gap' and self.n:stamp+=500
        n=min(n,30001)
        bufs[0][:n]=self.iq[self.n:self.n+n]
        if self.fault=='clip':bufs[0][0]=1
        self.n+=n
        return NS(ret=n,flags=0 if self.fault=='missing' else 4,timeNs=stamp)
    def deactivateStream(self,s):return 0
    def closeStream(self,s):self.closed=True

p=json.loads(subprocess.check_output(['node','-e',"""
const X=require('./dist/afs-cable'),M=require('./dist/afs-rf');
console.log(JSON.stringify(X.pack(M.defaults,{...X.defaults,seconds:.1,rate:16000000,moving:true},'abcdef0123456789')))
"""],cwd=root))
class Clock(Device):
    def __init__(self):
        super().__init__()
        self.offset=0
        self.edge=None
    def hasHardwareTime(self,what):return what=='PPS'
    def listSensors(self):return ['ref_locked']
    def setHardwareTime(self,ns,what):
        assert what=='PPS'
        self.edge=int(sim.now)+1
        self.offset=ns-self.edge*10**9
    def getHardwareTime(self,what=''):
        offset=self.offset if self.edge and sim.now>=self.edge else 0
        return offset+round((int(sim.now) if what else sim.now)*1e9)
sim=NS(now=.2)
sim.monotonic=lambda:sim.now
sim.monotonic_ns=lambda:round(sim.now*1e9)
sim.sleep=lambda dt:setattr(sim,'now',sim.now+dt)
profile=dict(fixture='Test pair',standard='Lab reference',expected_ns=437.5,uncertainty_ns=1,
             accuracy_ns=5,scatter_ns=3,rms_ns=10,jitter_ns=3,drift_ns_s=.5,coverage_pct=99)
def validation(**changes):
    return api['validation_profile'](dict(profile,**changes),dict(p,seconds=12))
fails(lambda:validation(uncertainty_ns=7),'uncertainty')
fails(lambda:validation(rms_ns=-1),'Invalid validation')
fails(lambda:api['validation_profile'](profile,p),'12 s')
g=api['align'].__globals__
old=g['time']
try:
    g['time']=sim
    pair=(Clock(),Clock())
    assert 11e9<api['align'](pair)<11.1e9 and pair[0].edge==pair[1].edge==3
    audit=validation()
    api['dwell'](pair,audit)
    assert audit['dwell_s']>=5 and min(audit['checks'])>=30 and min(audit['edges'])>=5
    pair[1].fault='lock'
    fails(lambda:api['check_clocks'](pair,audit),'lost')
    assert audit['fault']=='reference' and audit['side']=='RX'
finally:
    g['time']=old
probe=dict(p,channels=[dict(p['channels'][0],delay_ns=[0]*9)])
report=dict(rows=[],probes=[])
for fault,msg in [('lock','reference'),('pps','PPS')]:
    fails(lambda:api['clocks']((Device(),Device(fault))),msg)
for cal,plan in [(True,probe),(False,p)]:
    iq=np.empty(plan['samples'],np.complex64)
    api['cable']['synth'](plan,iq)
    track=api['Tracker'](plan,report,cal)
    def play(fault):
        tx,rx=Device(fault),Device(fault)
        tx.iq=iq
        rx.iq=np.pad(iq,(80000+7,80000-7))
        try:
            api['burst'](S,(tx,rx),(-5,lambda:None),iq,track)
        finally:
            assert rx.closed
            if 0<tx.n<len(tx.iq):assert tx.aborted
    play('')
    track.finish()
    if cal:
        assert abs(report['offset_ns']-437.5)<.1
    else:
        assert len(report['rows'])==5
        assert all(abs(m-b)<2 for t,b,m,q in report['rows'])
        for fault,msg in [('missing','timestamp'),('gap','discontinuity'),('clip','saturated'),('ack','acknowledgement')]:
            fails(lambda:play(fault),msg)
    demo=dict(rows=[],probes=[],offset_ns=217.4)
    model=api['Tracker'](plan,demo,cal)
    api['simulate'](model,False)
    model.finish()
    if cal:
        assert abs(demo['offset_ns']-217.4)<1
        demo['probes']=[None]*17
        fails(model.finish,'acquisition')
        demo['probes']=list(np.arange(17)*50.)
        fails(model.finish,'Unstable')
    else:
        assert all(abs(m-b-3-2*t-6*np.sin(4*t))<2 for t,b,m,q in demo['rows'])
        model.observe(.04,np.zeros(4096,complex))
        assert demo['rows'][-1][2] is None
print('Timed writes, pre-roll, real waveform loopback, delay, drift, gaps, lock loss, clipping, weak signals and ACK checks passed.')

# Exercise the complete CLI flow with all device entry points replaced.
import tempfile
from unittest.mock import patch
import sys
from contextlib import redirect_stdout
from io import StringIO
with tempfile.TemporaryDirectory() as folder:
    path=Path(folder)/'fixture.json'
    full=json.loads(subprocess.check_output(['node','-e',"""
const X=require('./dist/afs-cable'),M=require('./dist/afs-rf');
console.log(JSON.stringify(X.pack(M.defaults,X.defaults,'abcdef0123456789')))
"""],cwd=root))
    path.write_text(json.dumps(dict(full,validation=profile)))
    for case,want in [('ok','PASS'),('lock','FAIL'),('badcal','FAIL'),('drift','FAIL'),('gaps','FAIL'),('cancel','INCOMPLETE')]:
        calls=[]
        def fake_hardware(args,rate,tag,a):
            if case=='cancel':raise KeyboardInterrupt()
            a.update(stage='reference',checks=[35,35],edges=[5,5],dwell_s=5.1,tx_gain_db=0,rx_gain_db=2)
            if case=='lock':raise ValueError('lock failure')
            return ()
        def fake_burst(iq,track):
            calls.append(track.cal)
            r=track.report
            if track.cal:
                r.update(probes=[457.5 if case=='badcal' else 437.5]*17,probe_ns=19000000000)
            else:
                r.update(start_ns=21000000000)
                for i,t in enumerate(track.times):
                    pred=track.ch['rel_ns'][i+2]
                    y=t*.65 if case=='drift' else np.sin(t)
                    r['rows'].append([t,pred,None if case=='gaps' and i<10 else pred+float(y),.8])
        out=Path(folder)/(case+'.json')
        argv=['test',str(path),'--validate','--transmit','--no-monitor','--tx-serial','mockTX','--rx-serial','mockRX',
              '--rx-gain','2','--cabled','--max-output-dbm','0','--min-loss-db','50','--rx-limit-dbm','-20','--report',str(out)]
        class SmallArrays:
            def __getattr__(self,k):return getattr(np,k)
            def empty(self,*args):return np.empty(1,dtype=np.complex64)
        with patch.dict(g,hardware=fake_hardware,burst=fake_burst,np=SmallArrays(),
                        cable=dict(api['cable'],synth=lambda p,x:None)),patch.object(sys,'argv',argv),patch.object(sys,'stdin',NS(isatty=lambda:True)),redirect_stdout(StringIO()):
            try:
                api['main']()
                assert case=='ok'
            except (ValueError,KeyboardInterrupt,SystemExit):
                assert case!='ok'
        result=json.loads(out.read_text())
        assert result['validation']['outcome']==want,(case,result['validation'])
        assert len(calls)==(0 if case in ('cancel','lock') else 1 if case=='badcal' else 2)
        subprocess.run(['node','-e',"""
const A=require('./dist/afs-validation'),X=require('./dist/afs-cable');
const v=JSON.parse(require('fs').readFileSync(process.argv[1]));
const r=X.timing({options:X.defaults,model:require('./dist/afs-rf').defaults,tag:v.tag},v);
require('assert').equal(A.evaluate(r).verdict,v.validation.outcome)
""",str(out)],cwd=root,check=True)
print('Validation preflight, two-burst gates, no RF on lock failure, guarded error, drift, tracking loss, cancellation and browser verdicts passed.')
