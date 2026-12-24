#!/usr/bin/env python3
"""AFS cable bench. Local, finite playback only. Default operation makes no RF.
Requires Python 3.10+, NumPy and (only for output) SoapySDR with a TX driver.
Use only on an authorized shielded, terminated and attenuated cable fixture.
No antennas. Never connect an unattenuated transmitter to a receiver.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
from pathlib import Path
import re
import sys
import time
import numpy as np

FC = 2492028000
RATES = [16000000, 20000000, 20460000, 24000000, 25000000, 30720000]
# Checksums for the approved PRN 1-8 primary and tertiary sequences (LSIS v1 Annex 3).
CODES = [
 "5407026be54005e9fd7fd2146a47ed51bfc5f334d9748ce4b58e0b5e052b76db",
 "eb192f1f620acad5a6809ba7fcd36ce314f596af5d1590b2a0fa62ac8b0267d4",
 "746028c209f80751e11695bde990fde43f0a849d65fb5b7fb5ad738771069396",
 "3fd2107082549adae5f863d850d3f56c823854a1f2ca697920bd4fa3dbfc8970",
 "1fe8eac0e7c9e8d3679e5532651cf1ae70f8ac7e97ba0ed37a0f714f32f2057b",
 "adbf02b09d6a11acf79ff479a6733a1d7650fc467abbfc0c409851dbdb36bc02",
 "0cf46900958946b0d26d54243576143729dd5085c4d2043b79fa2c02ad910e2c",
 "c55c729987eddf617bfd28fd2d72b150e91913ad49a209cecaad6070b3a90d5b"
]

def require(test, message):
    if not test:
        raise ValueError(message)

def validate(plan):
    require(plan['format']=='afs-cable-1' and re.fullmatch('[a-f0-9]{16}',plan['tag']), 'Unknown plan')
    rate, seconds = plan['rate'], plan['seconds']
    require(type(rate) is int and rate in RATES and plan['carrier']==FC, 'Unexpected radio settings')
    require(type(seconds) in (int,float) and seconds in (.1,1,12) and plan['step']==.02 and
            plan['samples']==round((seconds+.06)*rate), 'Invalid duration')
    ids = set()
    require(1<=len(plan['channels'])<=8, 'Invalid link count')
    for ch in plan['channels']:
        prn = ch['id']
        require(type(prn) is int and 1<=prn<=8 and prn not in ids, 'Invalid PRN')
        ids.add(prn)
        codes = ch['codes']
        require([len(s) for s in codes]==[512,2558,375] and
                hashlib.sha256(''.join(codes).encode()).hexdigest()==CODES[prn-1], 'Unexpected PRN codes')
        require(re.fullmatch('CC63F74536F49E04A[0-9A-F]{1483}',ch['frame']), 'Invalid frame')
        delays = np.asarray(ch['delay_ns'],dtype=np.float64)
        require(delays.shape==(round(seconds/.02)+4,) and np.all((delays>=0)&(delays<=50000000)) and
                np.max(np.abs(np.diff(delays)))<400, 'Invalid delay history')
        require(0<ch['weight']<=1,'Invalid weight')

def signs(text,n):
    raw=bytes.fromhex(text+('0' if len(text)%2 else ''))
    return 1.-2.*np.unpackbits(np.frombuffer(raw,dtype=np.uint8))[:n].astype(np.float32)

def replica(text,n):
    # 8 samples per Q chip. Periodic filtering with a 7.972 MHz one-sided cutoff.
    x=np.repeat(signs(text,n),81840//n)
    h=np.fft.rfft(x)
    f=np.arange(len(h))*500.
    h*=np.clip((7972000.-f)/500000.,0.,1.)
    y=np.fft.irfft(h)
    return (y/np.sqrt(np.mean(y*y))).astype(np.float32)

def make_channel(ch):
    i,q,t=ch['codes']
    pilot=np.repeat(signs(t,1500),4)*np.tile(np.array([-1,-1,-1,1],dtype=np.float32),1500)
    return (replica(i,2046),replica(q,10230),signs(ch['frame'],6000),pilot,np.array(ch['delay_ns'])*1e-9,ch['weight'])

def synth(plan,target):
    """Generate the complete burst before arming. Nothing from a file goes straight to the DAC."""
    validate(plan)
    rate, length = plan['rate'],plan['samples']
    require(len(target)==length and target.dtype==np.complex64, 'Output size mismatch')
    channels=[make_channel(c) for c in plan['channels']]
    grid=np.arange(len(channels[0][4]))*.02
    # Bound all possible coherent sums by 0.1 of complex full scale.
    cap=sum(np.hypot(abs(i).max(),abs(q).max())*w for i,q,_,_,_,w in channels)
    block=131072
    peak=0.
    for start in range(0,length,block):
        end=min(length,start+block)
        time_s=np.arange(start,end,dtype=np.float64)/rate
        out=target[start:end]
        out.fill(0)
        for i,q,data,pilot,delay,w in channels:
            # The same propagation time drives code, symbol and carrier phase.
            d=np.interp(time_s,grid,delay)
            local=(time_s-.02-d)*500.
            k=np.floor(local)
            u=(local-k)*81840.
            k=k.astype(np.int32)%6000
            j=u.astype(np.int32)
            f=(u-j).astype(np.float32)
            j%=81840
            b=(j+1)%81840
            z=((1-f)*i[j]+f*i[b])*data[k]+1j*((1-f)*q[j]+f*q[b])*pilot[k]
            z*=np.exp((-2j*np.pi*FC)*d).astype(np.complex64)
            # Fill guard intervals with pilot and data repetitions, avoid a false second sync.
            gate=np.clip(np.minimum(time_s*1000,plan['seconds']*500+1-local),0.,1.)
            out+=z*(.099*w/cap)*gate.astype(np.float32)
        level=float(np.max(np.abs(out)))
        require(math.isfinite(level) and level<=.10001,'Invalid DAC level')
        peak=max(peak,level)
        if start%(block*256)==0:
            print('Preparing %3.0f%%'%(100*end/length),flush=True)
    require(peak>0,'Empty waveform')
    return peak

def safety(output, loss, limit):
    require(all(x is not None and math.isfinite(x) for x in (output,loss,limit)),
            'Supply verified --max-output-dbm, --min-loss-db and --rx-limit-dbm')
    require(-120<=output<=50 and 0<loss<=200 and -150<=limit<=50,'Check power and loss bounds')
    margin=limit-(output-loss)
    require(margin>=10, 'Insufficient margin. Use a properly rated, verified attenuated fixture.')
    return margin

def prepare_tx(S,dev,channel,rate):
    tx=S.SOAPY_SDR_TX
    require(0<=channel<dev.getNumChannels(tx),'TX channel unavailable')
    limits=dev.getGainRange(tx,channel)
    minimum=limits.minimum()
    require(math.isfinite(minimum),'Unknown gain floor')
    if dev.hasGainMode(tx,channel):
        dev.setGainMode(tx,channel,False)
        require(not dev.getGainMode(tx,channel),'Automatic gain still enabled')
    dev.setGain(tx,channel,minimum)
    dev.setSampleRate(tx,channel,rate)
    dev.setFrequency(tx,channel,FC)
    dev.setGain(tx,channel,minimum)
    def check():
        require(abs(dev.getFrequency(tx,channel)-FC)<=1,'Carrier readback mismatch')
        require(abs(dev.getSampleRate(tx,channel)-rate)<.5,'Sample rate unsupported. Select another bench rate.')
        require(abs(dev.getGain(tx,channel)-minimum)<.05,'Minimum gain could not be verified')
    check()
    return minimum,check

def send_once(S,dev,channel,rate,iq,confirm,*,prepared=None,start_ns=None,stop=None):
    """One stream activation. Never retry a failed burst or resume after a discontinuity."""
    minimum,check=prepared or prepare_tx(S,dev,channel,rate)
    confirm(minimum)
    stream=dev.setupStream(S.SOAPY_SDR_TX,S.SOAPY_SDR_CF32,[channel])
    active=False
    pending=False
    try:
        check()
        mtu=int(dev.getStreamMTU(stream))
        require(mtu>0,'Invalid stream MTU')
        timed=start_ns is not None
        size=65536 if timed else min(mtu,65536)
        require(dev.activateStream(stream)==0,'TX activation failed')
        active=True
        i=0
        lead=(start_ns-dev.getHardwareTime())/1e9 if timed else 0
        require(not timed or .05<lead<3,'Missed TX scheduling window')
        deadline=time.monotonic()+lead+len(iq)/rate+1.5
        status_supported=True
        ack=False
        def poll(timeout):
            nonlocal status_supported,ack
            if not status_supported:
                return
            result=dev.readStreamStatus(stream,timeoutUs=timeout)
            if result.ret==S.SOAPY_SDR_NOT_SUPPORTED:
                require(not timed,'Timed TX requires burst acknowledgement')
                status_supported=False
            elif result.ret!=S.SOAPY_SDR_TIMEOUT:
                require(result.ret==0,'TX stream fault or underrun: '+str(result.ret))
                if result.flags & S.SOAPY_SDR_END_BURST:
                    require(i==len(iq),'Unexpected early end of burst')
                    ack=True
        writes=0
        while i<len(iq):
            require(time.monotonic()<deadline,'TX deadline passed')
            n=min(size,len(iq)-i)
            last=i+n==len(iq)
            flags=S.SOAPY_SDR_END_BURST if last else 0
            require(stop is None or not stop.is_set(),'TX canceled')
            kw={}
            if timed and not i:
                flags|=S.SOAPY_SDR_HAS_TIME
                kw['timeNs']=start_ns
            pending=timed
            result=dev.writeStream(stream,[iq[i:i+n]],n,flags=flags,timeoutUs=200000+int(lead*1e6),**kw)
            require(0<result.ret<=n and (not last or result.ret==n),'Short final write or TX fault: '+str(result.ret))
            i+=result.ret
            pending=timed and i<len(iq)
            writes+=1
            if writes%128==0:
                poll(0)
        end=deadline if timed else min(deadline,time.monotonic()+.35)
        while status_supported and not ack and time.monotonic()<end:
            poll(25000)
        require(not timed or ack,'Timed TX completion unconfirmed')
        if not status_supported:
            time.sleep(.1)
        return 'burst-acknowledged' if ack else 'driver-accepted'
    finally:
        try:
            if pending:
                # SoapyUHD TX deactivation alone is a no-op. Submit metadata only.
                try:
                    marker=dev.writeStream(stream,[iq[:1]],0,flags=S.SOAPY_SDR_END_BURST,timeoutUs=100000)
                    require(marker.ret==0,'TX end marker rejected')
                except Exception:
                    print('End marker failed. Check physical disconnect immediately.',file=sys.stderr)
            if active:
                require(dev.deactivateStream(stream)==0,'Check hardware immediately. Stream deactivation failed.')
        finally:
            dev.closeStream(stream)

def run(args):
    path=Path(args.plan)
    require(path.stat().st_size<=1000000,'Plan too large')
    plan=json.loads(path.read_text(encoding='utf-8'))
    validate(plan)
    tag,rate,n=plan['tag'],plan['rate'],plan['samples']
    print('Plan',tag,'· PRNs',[c['id'] for c in plan['channels']])
    print(FC,'Hz ·',rate,'complex samples/s ·',n,'samples including guards · %.1f MB'%(n*8/1e6))
    if not args.transmit and not args.render:
        print('Plan checked. No device opened. Use --render PREFIX to generate SigMF.')
        return
    receipt=Path(args.receipt or ('afs-'+tag+('-tx' if args.transmit else '-render')+'.receipt.json'))
    require(not receipt.exists(),'Choose a new receipt path with --receipt.')
    if args.render:
        data=Path(args.render+'.sigmf-data')
        meta=Path(args.render+'.sigmf-meta')
        require(not meta.exists() and not data.exists(),'Choose a new file prefix')
        require(sys.byteorder=='little','Use a little-endian host for SigMF output')
        with data.open('x+b') as f:
            f.truncate(n*8)
            x=np.memmap(f,dtype=np.complex64,mode='r+',shape=(n,))
            peak=synth(plan,x)
            x.flush()
            del x
        doc={'global':{'core:datatype':'cf32_le','core:sample_rate':rate,'core:version':'1.2.0',
                       'core:description':'Synthetic AFS cable study '+tag},
             'captures':[{'core:sample_start':0,'core:frequency':FC}],'annotations':[]}
        with meta.open('x') as f:
            json.dump(doc,f,indent=2)
        outcome='rendered'
        print('Wrote',data,'and',meta,'without opening a radio.')
    else:
        require(sys.stdin.isatty() and args.device and args.cabled,
                'Live operation requires a local interactive terminal, explicit --device and --cabled confirmation.')
        margin=safety(args.max_output_dbm,args.min_loss_db,args.rx_limit_dbm)
        print('Worst-case receiver input %.2f dBm, margin %.2f dB.'%(args.max_output_dbm-args.min_loss_db,margin))
        print('Keep a physical RF disconnect available. Ctrl+C requests a software stop.')
        import SoapySDR as S
        x=np.empty(n,dtype=np.complex64)
        peak=synth(plan,x)
        require(input('Isolated cable, rated attenuators, DC protection, no antennas, authorized lab. Type CABLED to configure: ').strip()=='CABLED','Canceled')
        params=dict(part.strip().split('=',1) for part in args.device.split(','))
        require(params.get('driver') and params.get('driver')!='remote' and 'remote' not in params,
                'Select a specific local driver and radio')
        devices=S.Device.enumerate(params)
        require(len(devices)==1,'Select exactly one radio using driver and serial')
        dev=S.Device(devices[0])
        def confirm(minimum):
            print('TX channel',args.channel,'minimum gain',minimum,'dB. Verify the physical port and calibrated limits.')
            print('One %.3f s burst at %.3f MHz. Peak %.4f of digital full scale.'%(n/rate,FC/1e6,peak))
            expected='SEND '+tag
            require(input('Type '+expected+' to send once: ').strip()==expected,'Canceled')
        outcome=send_once(S,dev,args.channel,rate,x,confirm)
        if outcome=='driver-accepted':
            print('Samples accepted. The driver did not confirm burst completion. Check independent receiver data.')
        else:
            print('Driver reported end of burst. Verify the signal at the receiver.')
    with receipt.open('x') as f:
        json.dump(dict(format='afs-cable-receipt-1',tag=tag,utc=datetime.now(timezone.utc).isoformat(),
                       outcome=outcome,rate=rate,samples=n),f,indent=2)
    print('Receipt:',receipt)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('plan')
    group=p.add_mutually_exclusive_group()
    group.add_argument('--render',metavar='PREFIX',help='Render offline SigMF from plan')
    group.add_argument('--transmit',action='store_true',help='One finite local hardware burst')
    p.add_argument('--device',help='Local SoapySDR selector, driver=...,serial=...')
    p.add_argument('--channel',type=int,default=0)
    p.add_argument('--cabled',action='store_true',help='Confirm isolated, attenuated, no-antenna fixture')
    p.add_argument('--max-output-dbm',type=float,help='Calibrated upper bound at TX port including transients')
    p.add_argument('--min-loss-db',type=float,help='Verified minimum fixture loss at the carrier')
    p.add_argument('--rx-limit-dbm',type=float,help='Lower of equipment rating and linear test ceiling')
    p.add_argument('--receipt',help='New receipt path')
    try:
        run(p.parse_args())
    except KeyboardInterrupt:
        sys.exit('Stop requested. Confirm hardware output is disabled.')
    except Exception as e:
        sys.exit('Stopped: '+str(e))

if __name__=='__main__':
    main()
