#!/usr/bin/env python3
"""Receive-only stability recorder. Use a dedicated local UHD radio and an independent standard.
No TX stream, time reset or network listener. Keep the original CSV as measurement evidence.
"""
import argparse
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import sys
import time
import numpy as np

def require(ok,message):
    if not ok:
        raise ValueError(message)

def lock(d,pps):
    require(d.getClockSource()=='external' and str(d.readSensor('ref_locked')).lower() in ('1','true','locked'),
            'External 10 MHz lock lost')
    if pps:
        require(d.getTimeSource()=='external','External PPS source changed')

def pps_samples(d,seconds):
    # Last-edge timestamps are sampled in the SDR clock domain. Never discipline
    # or reset the device counter from the PPS under test.
    require(d.hasHardwareTime('PPS'),'Driver must expose last PPS timestamps')
    last=int(d.getHardwareTime('PPS'))
    first=None
    for i in range(seconds+1):
        deadline=time.monotonic()+1.7
        while True:
            time.sleep(.04)
            stamp=int(d.getHardwareTime('PPS'))
            if stamp!=last:
                break
            require(time.monotonic()<deadline,'PPS stopped')
        lock(d,True)
        if first is None:
            first=stamp
        else:
            require(abs(stamp-last-1000000000)<1000000,'Missing edge or clock step')
        last=stamp
        yield i,stamp-first-i*1000000000

RATE=1000000
IF=125000
BLOCK=1000
def phases(blocks):
    # 1 ms coherent integrations at +125 kHz. Block boundaries are whole IF cycles.
    mixer=np.exp(-2j*np.pi*IF*np.arange(BLOCK)/RATE)
    prev=total=None
    i=0
    for samples in blocks:
        peak=float(np.max(abs(samples.view(np.float32))))
        require(peak<.995,'ADC clipping or invalid samples')
        z=samples.reshape(-1,BLOCK)
        tones=np.sum(z*mixer,axis=1)/BLOCK
        rms=np.sqrt(np.mean(abs(z)**2,axis=1))
        require(np.all(abs(tones)>np.maximum(1e-5,.25*rms)),'Weak or incoherent tone')
        for v in tones:
            if prev is None:
                total=0.
            else:
                delta=float(np.angle(v*prev.conjugate()))
                require(abs(delta)<.8*np.pi,'Phase step too large. Check tone offset and continuity.')
                total+=delta
            yield i/1000,total
            prev=v
            i+=1

def cw_blocks(S,d,args):
    rx=S.SOAPY_SDR_RX
    freq=args.carrier-IF
    d.setSampleRate(rx,0,RATE)
    d.setFrequency(rx,0,freq)
    if d.hasGainMode(rx,0):
        d.setGainMode(rx,0,False)
        require(not d.getGainMode(rx,0),'Disable AGC')
    d.setGain(rx,0,args.gain)
    require(abs(d.getFrequency(rx,0)-freq)<=1 and abs(d.getSampleRate(rx,0)-RATE)<.5 and
            abs(d.getGain(rx,0)-args.gain)<.05,'Unsupported tuning, rate or fixed gain')
    stream=d.setupStream(rx,S.SOAPY_SDR_CF32,[0])
    active=False
    try:
        lock(d,False)
        require(d.activateStream(stream)==0,'RX activation failed')
        active=True
        buf=np.empty(50000,np.complex64)
        count=0
        origin=None
        # Discard the first second for settling. Validate every RX timestamp.
        for k in range((args.seconds+1)*20):
            at=0
            while at<len(buf):
                r=d.readStream(stream,[buf[at:]],len(buf)-at,timeoutUs=1500000)
                require(0<r.ret<=len(buf)-at and r.flags&S.SOAPY_SDR_HAS_TIME,'RX overflow or missing timestamp')
                if origin is None:
                    origin=r.timeNs
                require(abs(r.timeNs-origin-count*1000)<500,'RX discontinuity')
                at+=r.ret
                count+=r.ret
            if k%5==0:
                lock(d,False)
            if k>=20:
                yield buf
        lock(d,False)
    finally:
        try:
            if active:
                d.deactivateStream(stream)
        finally:
            d.closeStream(stream)

def averaged(points,rate):
    """Average unwrapped millisecond observations in equal non-overlapping blocks."""
    width=1000//rate
    total=0.
    try:
        for i,(_,phase) in enumerate(points):
            total+=phase
            if (i+1)%width==0:
                yield (i//width)/rate,total/width
                total=0.
    finally:
        points.close()

TYPES=('other','gpsdo','gps-rb','rubidium','cesium')

class Holdover:
    """Log operator observations. Never send commands to the clock."""
    def __init__(self,total,demo):
        self.total=total
        self.demo=demo
        self.index=0
        self.next_poll=0.
        if not demo:
            print('Begin with the clock locked. Keep the 10 MHz output and independent standard connected.')
            print('Enter H at loss of steering, R on restoration, L on confirmed relock.')
            print('Press Enter after each marker. Labels apply to the next recorded sample.')

    def sample(self,i):
        states=('locked','holdover','recovery','locked')
        if self.index==3:
            return states[3]
        expected='hrl'[self.index]
        if self.demo:
            key=expected if i>=self.total*(.2,.8,.92)[self.index] else ''
        else:
            now=time.monotonic()
            if now<self.next_poll:
                return states[self.index]
            self.next_poll=now+.02
            if sys.platform=='win32':
                import msvcrt
                key=msvcrt.getwch().strip().lower() if msvcrt.kbhit() else ''
            else:
                import select
                key=sys.stdin.readline().strip().lower() if select.select([sys.stdin],[],[],0)[0] else ''
        if key==expected:
            self.index+=1
            print('Observation',i,'entered',states[self.index],flush=True)
        elif key:
            print('Expected',expected.upper(),'at the next clock transition.')
        return states[self.index]

def record(args):
    pps=args.input=='pps'
    rate=1 if pps else args.phase_rate
    require(128<=args.seconds*rate<=1209600,
            'Choose a duration yielding 128 to 1,209,600 samples')
    for label in (args.radio,args.clock,args.standard):
        require(re.fullmatch('[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}',label),'Use short lab aliases')
    if not pps:
        require(args.carrier is not None and 1e6<=args.carrier<=6e9,'Specify the independent input carrier in Hz')
    meta=dict(format='sdr-stability-1',radio=args.radio,clock=args.clock,standard=args.standard,
              source='demo' if args.demo else 'receiver',kind=args.input,
              hz=10000000 if pps else args.carrier,expected=args.seconds*rate+int(pps))
    meta['clock_type']=getattr(args,'clock_type','other')
    marked=getattr(args,'holdover',False)
    if marked:
        meta['markers']='demo' if args.demo else 'operator'
    require(not Path(args.output).exists(),'Choose a new CSV path')
    if args.demo:
        rng=np.random.default_rng(5413)
        step=1/rate
        samples=((i*step,.02*i*step+float(rng.normal(0,.3 if pps else .001))) for i in range(meta['expected']))
    else:
        require(sys.stdin.isatty() and re.fullmatch('[A-Za-z0-9_-]{1,64}',args.serial or ''),'Specify one local serial in an interactive terminal')
        if not pps:
            require(args.gain is not None and math.isfinite(args.gain),'Specify fixed --gain in dB')
            meta['gain_db']=args.gain
        print('Use a dedicated device with external 10 MHz. Verify the independent reference and instrument input ratings.')
        if not pps:
            print('Shielded, attenuated CW cable only. Check input power, DC protection and gain before connection.')
        require(input('Type RECEIVE to configure the local instrument: ').strip()=='RECEIVE','Canceled')
        import SoapySDR as S
        found=S.Device.enumerate(dict(driver='uhd',serial=args.serial))
        require(len(found)==1 and found[0]['serial']==args.serial,'Select exactly one local UHD device')
        d=S.Device(found[0])
        d.setClockSource('external')
        if pps:
            d.setTimeSource('external')
        require('ref_locked' in d.listSensors(),'Reference sensor unavailable')
        for _ in range(120):
            if str(d.readSensor('ref_locked')).lower() in ('1','true','locked'):
                break
            time.sleep(.1)
        lock(d,pps)
        samples=pps_samples(d,args.seconds) if pps else averaged(phases(cw_blocks(S,d,args)),rate)
    events=Holdover(meta['expected'],args.demo) if marked else None
    meta['utc']=datetime.now(timezone.utc).isoformat()
    count=0
    with open(args.output,'x',encoding='utf-8') as f:
        f.write('# '+json.dumps(meta)+'\n')
        f.write('elapsed_s,'+('time_error_ns' if pps else 'phase_rad')+(',state' if marked else '')+'\n')
        try:
            for t,x in samples:
                state=events.sample(count) if events else None
                if args.demo and marked:
                    age=max(0,t-.2*meta['expected']/rate)
                    recovery=max(0,t-.8*meta['expected']/rate)
                    offset=.05*(age-recovery)*math.exp(-6*recovery/(args.seconds*.12))
                    x+=offset if pps else -offset*2*math.pi*meta['hz']*1e-9
                f.write(f'{t},{x:.15g}'+(','+state if state else '')+'\n')
                count+=1
                if count%rate==0:
                    f.flush()
                if not args.demo and count%(60*rate)==0:
                    print(count,'observations',flush=True)
            require(count==meta['expected'],'Incomplete capture')
            if marked and events.index<3:
                print('Some transitions were not marked. No unobserved recovery is assumed.')
            f.write('# complete\n')
        finally:
            samples.close()
    print('Saved',count,'observations to',args.output)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output')
    p.add_argument('--input',required=True,choices=['pps','cw'])
    for k in ['radio','clock','standard']:
        p.add_argument('--'+k,required=True,help='Lab alias')
    p.add_argument('--seconds',required=True,type=int)
    p.add_argument('--clock-type',choices=TYPES,default='other')
    p.add_argument('--holdover',action='store_true',help='Mark loss of steering, restoration and relock in the terminal')
    p.add_argument('--carrier',type=float,help='Physical input tone frequency in Hz')
    p.add_argument('--phase-rate',type=int,choices=(1,10,100,1000),default=1000,help='CW phase records per second')
    p.add_argument('--gain',type=float)
    a=p.add_mutually_exclusive_group(required=True)
    a.add_argument('--demo',action='store_true')
    a.add_argument('--serial')
    record(p.parse_args())

if __name__=='__main__':
    try:
        main()
    except KeyboardInterrupt:
        sys.exit('Stopped. The partial file is incomplete.')
    except Exception as exc:
        sys.exit('Stopped: '+str(exc))
