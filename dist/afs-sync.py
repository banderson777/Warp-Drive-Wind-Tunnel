#!/usr/bin/env python3
"""Two finite AFS bursts on an isolated fixture, or a software-only timing demo.
Keep afs-cable.py beside this file. The loopback monitor has no radio controls.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
from pathlib import Path
from queue import Queue, Full
import re
import runpy
import secrets
import sys
from threading import Event, Thread
import time
import numpy as np

cable=runpy.run_path(str(Path(__file__).with_name('afs-cable.py')))
require,FC=cable['require'],cable['FC']
BILLION=10**9
EPOCH=10*BILLION
N=4096
SEARCH=256
ORIGIN='https://gravitational-research-platform.ben-anderson534104.chatgpt.site'

def wait_for(condition,message,timeout=1.6):
    deadline=time.monotonic()+timeout
    while not condition():
        require(time.monotonic()<deadline,message)
        time.sleep(.005)

def locked(d):
    return str(d.readSensor('ref_locked')).lower() in ('true','1','locked')

def validation_profile(profile,plan):
    """The lab chooses limits before collecting samples. No serials in reports."""
    fields={'expected_ns','uncertainty_ns','accuracy_ns','scatter_ns','rms_ns','jitter_ns','drift_ns_s','coverage_pct'}
    require(plan['seconds']==12 and isinstance(profile,dict) and set(profile)==fields|{'fixture','standard'},
            'Use a 12 s validation plan with the full lab profile')
    for k in ('fixture','standard'):
        require(isinstance(profile[k],str) and re.fullmatch('[A-Za-z0-9][A-Za-z0-9 ._-]{0,47}',profile[k]),'Invalid lab reference')
    for k in fields:
        x=profile[k]
        require(type(x) in (float,int) and math.isfinite(x) and abs(x)<=100000 and (k=='expected_ns' or x>0),
                'Invalid validation limit: '+k)
    require(abs(profile['expected_ns'])<252e9/plan['rate'] and profile['uncertainty_ns']<=profile['accuracy_ns']
            and 90<=profile['coverage_pct']<=100,'Check reference uncertainty, search window and minimum coverage')
    return dict(profile=profile,checks=[0,0],edges=[0,0],grid_ns=[0,0],dwell_s=0,bursts=0,
                stage='setup',outcome='PENDING',fault=None)

def check_clocks(pair,audit):
    if not audit:
        return clocks(pair)
    try:
        return clocks(pair,audit)
    except Exception:
        audit['fault']='reference'
        raise

def dwell(pair,audit):
    first=check_clocks(pair,audit)
    deadline=time.monotonic()+7
    while audit['dwell_s']<5 or min(audit['checks'])<30:
        require(time.monotonic()<deadline,'Clock verification timed out')
        time.sleep(.15)
        now=check_clocks(pair,audit)
        require(now>=first,'Radio clock stepped backwards')
        audit['dwell_s']=math.floor((now-first)/1e6)/1000
    require(min(audit['edges'])>=5,'Insufficient consecutive PPS observations')

def calibration_checks(report):
    p=report['validation']['profile']
    delta=report['offset_ns']-p['expected_ns']
    return dict(error_ns=delta,guarded_ns=abs(delta)+p['uncertainty_ns'],
                accurate=abs(delta)+p['uncertainty_ns']<=p['accuracy_ns'],
                repeatable=report['scatter_ns']<=p['scatter_ns'])

def stability_checks(report):
    p=report['validation']['profile']
    values=[(t,m-b) for t,b,m,q in report['rows'] if m is not None]
    require(len(values)>1,'Insufficient tracking for drift')
    t,y=np.array(values).T
    x=t-t.mean()
    metrics=dict(coverage_pct=len(y)*100/600,rms_ns=float(np.sqrt(np.mean(y*y))),
                 jitter_ns=float(np.std(y)),drift_ns_s=float(x@(y-y.mean())/(x@x)))
    metrics['stable']=(len(report['rows'])==600 and metrics['coverage_pct']>=p['coverage_pct']
                       and all(abs(metrics[k])<=p[k] for k in ('rms_ns','jitter_ns','drift_ns_s')))
    return metrics

def finish_validation(report):
    audit=report['validation']
    if report['mode']!='hardware':
        audit['outcome']='DEMO'
        return
    if report['phase']=='stopped':
        audit['outcome']='INCOMPLETE' if audit['fault']=='canceled' else 'FAIL'
        return
    cal=calibration_checks(report)
    timing=stability_checks(report)
    audit['metrics']={**cal,**timing}
    reference=(report.get('reference')=='external-pps' and audit['dwell_s']>=5 and min(audit['edges'])>=5
               and max(audit['grid_ns'])<=100 and min(audit['checks'])>=30 and audit['bursts']==2
               and audit.get('margin_db',0)>=10 and report.get('start_ns',0)>report.get('probe_ns',0)>0
               and all(math.isfinite(audit.get(k,math.nan)) for k in ('tx_gain_db','rx_gain_db')))
    probes=[x for x in report['probes'] if x is not None]
    valid=(len(report['probes'])==17 and len(probes)>=14 and abs(float(np.median(probes))-report['offset_ns'])<1e-5
           and abs(float(np.std(probes))-report['scatter_ns'])<1e-5)
    passed=reference and valid and cal['accurate'] and cal['repeatable'] and timing['stable'] and not audit['fault']
    audit.update(stage='finished',outcome='PASS' if passed else 'FAIL')
def clocks(pair,audit=None):
    # Host reads catch whole-edge slips. Only RF correlation estimates path skew.
    start=time.monotonic_ns()
    now=[]
    for i,d in enumerate(pair):
        if audit:
            audit['side']=('TX','RX')[i]
        require(locked(d) and d.getClockSource()==d.getTimeSource()=='external','External reference lost')
        last=d.getHardwareTime('PPS')
        t=d.getHardwareTime()
        require(last>=EPOCH-100 and 0<=t-last<1.1e9 and abs((last+BILLION//2)%BILLION-BILLION//2)<=100,
                'Missing or displaced PPS')
        if audit:
            prev=audit.setdefault('last_ns',[None,None])[i]
            if prev is not None and prev!=last:
                require(abs(last-prev-BILLION)<=200,'PPS observation skipped')
                audit['edges'][i]+=1
            audit['last_ns'][i]=last
            audit['checks'][i]+=1
            audit['grid_ns'][i]=max(audit['grid_ns'][i],abs((last+BILLION//2)%BILLION-BILLION//2))
            audit.pop('side',None)
        now.append(t)
    duration=time.monotonic_ns()-start
    require(duration<200000000 and max(now)-min(now)<=duration+1000000,'Radio epochs disagree')
    return max(now)

def align(pair):
    for d in pair:
        require(d.hasHardwareTime('PPS') and 'ref_locked' in d.listSensors(),'Need last/next PPS and ref_locked support')
    wait_for(lambda:all(locked(d) for d in pair),'10 MHz reference did not lock',12)
    old=[d.getHardwareTime('PPS') for d in pair]
    # First observe an edge, then require all devices to see the following one together.
    wait_for(lambda:all(d.getHardwareTime('PPS')!=t for d,t in zip(pair,old)),'No PPS')
    old=[d.getHardwareTime('PPS') for d in pair]
    wait_for(lambda:pair[0].getHardwareTime('PPS')!=old[0],'PPS did not advance')
    edge=time.monotonic()
    wait_for(lambda:all(abs(d.getHardwareTime('PPS')-t-BILLION)<=100 for d,t in zip(pair,old)),
             'Check common PPS distribution',.15)
    for d in pair:
        d.setHardwareTime(EPOCH,'PPS')
    require(time.monotonic()-edge<.45,'Late PPS initialization')
    for target in (EPOCH,EPOCH+BILLION):
        # Avoid accepting a pre-reset value that happens to equal the target.
        time.sleep(max(0,edge+1.04+(target-EPOCH)/BILLION-time.monotonic()))
        require(all(abs(d.getHardwareTime('PPS')-target)<=100 for d in pair),'PPS epoch verification failed')
    return clocks(pair)

def reference(rep,t,d):
    i,q,data,pilot,_,_=rep
    phase=(t-.02-d)*500
    whole=np.floor(phase)
    u=(phase-whole)*81840
    k=whole.astype(int)%6000
    j=u.astype(int)%81840
    f=u-np.floor(u)
    b=(j+1)%81840
    return ((1-f)*i[j]+f*i[b])*data[k]+1j*((1-f)*q[j]+f*q[b])*pilot[k]

def estimate(samples,rep,rate,t):
    # Search only near predicted arrival, with an integer-sample code replica.
    # Remove modeled carrier rotation but leave fractional code delay to the data.
    grid=np.arange(len(rep[4]))*.02
    offsets=np.arange(-N//2,N//2)/rate
    d=np.interp(t+offsets,grid,rep[4])
    coarse=round(d[N//2]*rate)
    code=reference(rep,t+offsets,coarse/rate)
    code[:SEARCH]=code[-SEARCH:]=0
    rx=(samples-samples.mean())*np.exp(2j*np.pi*FC*(d-d[N//2]))
    power=np.linalg.norm(code)*np.linalg.norm(rx)
    if not power>1e-10:
        return None,0.
    spectrum=np.fft.fft(rx)*np.conj(np.fft.fft(code))
    corr=abs(np.fft.ifft(spectrum))
    peaks=np.r_[corr[-SEARCH:],corr[:SEARCH+1]]/power
    index=int(peaks.argmax())
    score=float(peaks[index])
    lag=index-SEARCH
    peaks[max(0,index-5):index+6]=0
    if abs(lag)>=SEARCH-1 or score<.12 or score<1.6*peaks.max():
        return None,score
    # Local fractional-delay DFT, maximizing correlation magnitude over phase.
    rotated=spectrum*np.exp(2j*np.pi*np.fft.fftfreq(N)*lag)
    freq=2j*np.pi*np.fft.fftfreq(N)
    delta=0.
    for step in (.5,.15,.04):
        a,b,c=[abs(np.sum(rotated*np.exp(freq*(delta+h)))) for h in (-step,0,step)]
        if 2*b>a+c:
            delta+=np.clip(.5*(c-a)/(2*b-a-c),-1,1)*step
    return float((coarse+lag+delta)*BILLION/rate),score

class Tracker:
    def __init__(self,p,report,cal):
        self.rep=cable['make_channel'](p['channels'][0])
        self.rate=p['rate']
        self.ch=p['channels'][0]
        self.report=report
        self.cal=cal
        self.times=[.02+j*.005 for j in range(17)] if cal else [.04+j*.02 for j in range(round(p['seconds']*50))]

    def observe(self,t,samples,stamp_error=0):
        raw,q=estimate(samples,self.rep,self.rate,t)
        if raw is not None:
            raw+=stamp_error
        if self.cal:
            self.report['probes'].append(None if raw is None else round(raw,5))
        else:
            j=round(t/.02)
            pred=self.ch['rel_ns'][j]
            baseline=self.ch['delay_ns'][j]-pred
            measured=None if raw is None else round(raw-self.report['offset_ns']-baseline,6)
            self.report['rows'].append([round(t,4),round(pred,6),measured,round(q,5)])

    def finish(self):
        if self.cal:
            valid=[x for x in self.report['probes'] if x is not None]
            require(len(valid)>=14,'Calibration acquisition failed')
            off=float(np.median(valid))
            sigma=float(np.std(valid))
            require(sigma<.4*BILLION/self.rate and abs(off)<(SEARCH-4)*BILLION/self.rate,
                    'Unstable or out-of-range calibration')
            self.report.update(offset_ns=off,scatter_ns=round(sigma,5))
        else:
            require(any(x[2] is not None for x in self.report['rows']),'No tracking lock')

def simulate(track,pace):
    rng=np.random.default_rng(2026)
    origin=time.monotonic()
    for t in track.times:
        # Known fixture delay plus an independent drift and sinusoidal perturbation.
        extra=217.4+(0 if track.cal else 3+2*t+6*np.sin(4*t))
        u=t+np.arange(-N//2,N//2)/track.rate-extra*1e-9
        d=np.interp(u,np.arange(len(track.rep[4]))*.02,track.rep[4])
        iq=reference(track.rep,u,d)*np.exp(-2j*np.pi*FC*d)
        iq+=.24*(rng.normal(size=N)+1j*rng.normal(size=N))
        if pace:
            time.sleep(max(0,origin+t-time.monotonic()))
        track.observe(t,iq)

def receive(S,rx,stream,start,count,track,put,stop):
    rate=track.rate
    first=start-5000000
    positions=[round((t+.005)*rate)-N//2 for t in track.times]
    buf=np.empty(65536,np.complex64)
    window=np.empty(N,np.complex64)
    index=total=0
    tolerance=.5*BILLION/rate
    while total<count:
        require(not stop.is_set(),'Stream stopped')
        size=min(len(buf),count-total)
        r=rx.readStream(stream,[buf],size,timeoutUs=300000 if total else 3500000)
        require(0<r.ret<=size and r.flags&S.SOAPY_SDR_HAS_TIME,'RX fault or missing timestamp: '+str(r.ret))
        error=r.timeNs-first-total*BILLION/rate
        require(abs(error)<tolerance,'RX timestamp discontinuity')
        end=total+r.ret
        require(not r.flags&S.SOAPY_SDR_END_BURST or end==count,'Truncated RX')
        peak=np.max(np.abs(buf[:r.ret].view(np.float32)))
        require(peak<.995,'Invalid or saturated ADC samples')
        while index<len(positions) and positions[index]<end:
            at=positions[index]
            a=max(at,total)
            b=min(end,at+N)
            window[a-at:b-at]=buf[a-total:b-total]
            if a<=at+N//2<b:
                center_error=error
            if b<at+N:
                break
            put((track.times[index],window.copy(),center_error))
            index+=1
        total=end
    require(index==len(positions),'Incomplete capture')

def burst(S,pair,prepared,iq,track):
    tx,rx=pair
    audit=track.report.get('validation')
    rate=track.rate
    stream=rx.setupStream(S.SOAPY_SDR_RX,S.SOAPY_SDR_CF32,[0])
    active=False
    stop=Event()
    queue=Queue(32)
    def analyze():
        while True:
            item=queue.get()
            if item is None:
                return
            track.observe(*item)
    def guard():
        while not stop.wait(.15):
            check_clocks(pair,audit)
    def guarded(fn,*args,**kw):
        try:
            return fn(*args,**kw)
        except BaseException as e:
            faults.append(e)
            stop.set()
            raise
    faults=[]
    try:
        now=check_clocks(pair,audit)
        start=((now+999999999)//BILLION+1)*BILLION
        track.report['probe_ns' if track.cal else 'start_ns']=start
        count=len(iq)+round(.01*rate)
        require(rx.activateStream(stream,S.SOAPY_SDR_HAS_TIME|S.SOAPY_SDR_END_BURST,
                start-5000000,count)==0,'Timed RX activation failed')
        active=True
        with ThreadPoolExecutor(3) as pool:
            analysis=pool.submit(guarded,analyze)
            watch=pool.submit(guarded,guard)
            send=pool.submit(guarded,cable['send_once'],S,tx,0,rate,iq,lambda gain:None,
                             prepared=prepared,start_ns=start,stop=stop)
            try:
                receive(S,rx,stream,start,count,track,queue.put_nowait,stop)
                send.result()
            except Full:
                raise ValueError('Processing overrun')
            except Exception as e:
                raise faults[0] if faults else e
            finally:
                stop.set()
                while not analysis.done():
                    try:
                        queue.put(None,timeout=.05)
                        break
                    except Full:
                        continue
            analysis.result()
            watch.result()
        check_clocks(pair,audit)
    finally:
        try:
            if active:
                require(rx.deactivateStream(stream)==0,'RX stop failed')
        finally:
            rx.closeStream(stream)

def hardware(args,rate,tag,audit=None):
    import SoapySDR as S
    require(input('Authorized shielded cable, attenuation, DC protection, no antennas, common 10 MHz and PPS. Type CABLED to configure: ').strip()=='CABLED','Canceled')
    def open_device(serial):
        found=S.Device.enumerate(dict(driver='uhd',serial=serial))
        require(len(found)==1 and found[0]['serial']==serial,'Specify one local UHD serial per radio')
        d=S.Device(found[0])
        d.setClockSource('external')
        d.setTimeSource('external')
        return d
    tx=open_device(args.tx_serial)
    rx=open_device(args.rx_serial)
    prepared=cable['prepare_tx'](S,tx,0,rate)
    direction=S.SOAPY_SDR_RX
    rx.setSampleRate(direction,0,rate)
    rx.setFrequency(direction,0,FC)
    if rx.hasGainMode(direction,0):
        rx.setGainMode(direction,0,False)
        require(not rx.getGainMode(direction,0),'RX AGC still active')
    rx.setGain(direction,0,args.rx_gain)
    require(abs(rx.getGain(direction,0)-args.rx_gain)<.05 and abs(rx.getSampleRate(direction,0)-rate)<.5
            and abs(rx.getFrequency(direction,0)-FC)<=1,'RX gain, rate or frequency mismatch')
    print('Both channels 0 · TX minimum gain',prepared[0],'dB · RX gain',args.rx_gain,'dB.')
    if audit:
        audit.update(tx_gain_db=float(prepared[0]),rx_gain_db=args.rx_gain)
        print('Validation settings:',json.dumps(audit['profile']))
    print('Verify ports and calibrated limits. Keep a physical disconnect available. Ctrl+C cannot retract queued samples.')
    phrase='SEND TWO '+tag
    require(input('Type '+phrase+' to authorize calibration and one measurement: ').strip()==phrase,'Canceled')
    if audit:
        audit['stage']='reference'
    align((tx,rx))
    if audit:
        dwell((tx,rx),audit)
        print('External clock checks passed on both radios. PPS edges:',audit['edges'])
    return S,(tx,rx),prepared

def monitor(report,origin):
    key=secrets.token_urlsafe(32)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*a):
            pass
        def serve(self,preflight):
            if (self.headers.get('Origin')!=origin or self.headers.get('Host')!='127.0.0.1:48674'
                    or self.path!='/timing'):
                return self.send_error(403)
            if not preflight and not secrets.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+key).encode()):
                return self.send_error(403)
            body=b'' if preflight else json.dumps(report,allow_nan=False).encode()
            self.send_response(204 if preflight else 200)
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Access-Control-Allow-Methods','GET')
            self.send_header('Access-Control-Allow-Headers','Authorization')
            self.send_header('Access-Control-Allow-Private-Network','true')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Type','application/json')
            self.send_header('Content-Length',str(len(body)))
            self.end_headers()
            if body:
                self.wfile.write(body)
        def do_OPTIONS(self):
            self.serve(True)
        def do_GET(self):
            self.serve(False)
    server=ThreadingHTTPServer(('127.0.0.1',48674),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    print('Read-only monitor key:',key,flush=True)
    return server

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan')
    modes=parser.add_mutually_exclusive_group(required=True)
    modes.add_argument('--demo',action='store_true')
    modes.add_argument('--transmit',action='store_true')
    parser.add_argument('--cabled',action='store_true')
    parser.add_argument('--validate',action='store_true',help='Require the frozen hardware acceptance profile from a validation plan')
    parser.add_argument('--tx-serial')
    parser.add_argument('--rx-serial')
    for name in ('rx-gain','max-output-dbm','min-loss-db','rx-limit-dbm'):
        parser.add_argument('--'+name,type=float)
    parser.add_argument('--report',help='New JSON report path')
    parser.add_argument('--no-monitor',action='store_true')
    parser.add_argument('--origin',choices=[ORIGIN,'http://127.0.0.1:48261'],default=ORIGIN)
    args=parser.parse_args()
    path=Path(args.plan)
    require(path.stat().st_size<=1000000,'Plan too large')
    plan=json.loads(path.read_text(encoding='utf-8'))
    cable['validate'](plan)
    require(args.validate==('validation' in plan),'Use --validate exactly with a validation plan')
    audit=validation_profile(plan['validation'],plan) if args.validate else None
    rate,tag=plan['rate'],plan['tag']
    ch=plan['channels'][0]
    require(len(ch.get('rel_ns',[]))==len(ch['delay_ns']) and all(math.isfinite(v) for v in ch['rel_ns']),
            'Download a new plan with relativistic predictions')
    probe=dict(plan,channels=[dict(ch,weight=1.,delay_ns=[0]*9)],samples=round(.16*rate),seconds=.1)
    print('Plan',tag,'- tracking PRN',ch['id'],'-',rate,'S/s - 2492.028 MHz - 160 ms calibration +',plan['seconds']+.06,'s test')
    if args.transmit:
        require('prepare_tx' in cable,'Download the latest afs-cable.py beside afs-sync.py')
        require(args.cabled and sys.stdin.isatty() and args.tx_serial!=args.rx_serial and
                all(re.fullmatch('[A-Za-z0-9_-]{1,64}',x or '') for x in (args.tx_serial,args.rx_serial))
                and args.rx_gain is not None and math.isfinite(args.rx_gain),
                'Use an interactive console, --cabled, distinct UHD serials and fixed RX gain')
        margin=cable['safety'](args.max_output_dbm,args.min_loss_db,args.rx_limit_dbm)
        print('Verified input margin (dB):',margin)
        if audit:
            audit['margin_db']=margin
    else:
        print('SYNTHETIC · single-link demo, no radios')
    stamp=datetime.now(timezone.utc)
    output=Path(args.report or ('afs-'+tag+stamp.strftime('-%Y%m%dT%H%M%S%f')+'.timing.json'))
    report=dict(format='afs-sync-1',tag=tag,utc=stamp.isoformat(),rate=rate,prn=ch['id'],
                mode='demo' if args.demo else 'hardware',phase='waiting',probes=[],rows=[])
    if audit:
        report['validation']=audit
    server=None
    with output.open('x',encoding='utf-8') as file:
        try:
            if not args.no_monitor:
                server=monitor(report,args.origin)
                input('Connect the monitor in the bench, then press Enter here to prepare. ')
            if args.transmit:
                report.update(phase='preparing')
                signals=[]
                for p in (probe,plan):
                    signals.append(np.empty(p['samples'],np.complex64))
                    cable['synth'](p,signals[-1])
                report.update(phase='aligning')
                devices=hardware(args,rate,tag,audit)
                report.update(reference='external-pps')
            for i,p in enumerate((probe,plan)):
                track=Tracker(p,report,i==0)
                if audit:
                    audit['stage']='stability' if i else 'calibration'
                report.update(phase='measuring' if i else 'calibrating')
                if args.demo:
                    simulate(track,not args.no_monitor)
                else:
                    burst(*devices,signals[i],track)
                    if audit:
                        audit['bursts']+=1
                track.finish()
                if not i:
                    print('Fixture offset %.3f ns · scatter %.3f ns'%(report['offset_ns'],report['scatter_ns']))
                    if audit and args.transmit:
                        cal=calibration_checks(report)
                        audit['metrics']=cal
                        require(cal['accurate'] and cal['repeatable'],'Calibration outside lab limits. Measurement blocked.')
            if audit:
                finish_validation(report)
            report.update(phase='complete')
            errors=[m-p for _,p,m,_ in report['rows'] if m is not None]
            print(len(errors),'epochs tracked · RMS %.3f ns'%np.sqrt(np.mean(np.square(errors))))
        except BaseException as exc:
            report.update(phase='stopped')
            if audit:
                canceled=isinstance(exc,(KeyboardInterrupt,EOFError)) or str(exc)=='Canceled'
                audit['fault']=audit['fault'] or ('canceled' if canceled else audit['stage'])
                finish_validation(report)
            raise
        finally:
            if audit:
                print('Hardware validation:',audit['outcome'],audit['fault'] or '',audit.get('metrics',{}))
            json.dump(report,file,allow_nan=False)
            file.flush()
            print('Report:',output,flush=True)
            if server:
                if report['phase']=='complete':
                    input('Press Enter to close the read-only monitor. ')
                else:
                    time.sleep(.65)
                server.shutdown()
                server.server_close()
    if audit and audit['outcome']=='FAIL':
        sys.exit(2)

if __name__=='__main__':
    try:
        main()
    except KeyboardInterrupt:
        sys.exit('Stop requested. Verify output is disabled.')
    except Exception as e:
        sys.exit('Stopped: '+str(e))
